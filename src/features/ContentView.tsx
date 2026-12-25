import React, { forwardRef, useImperativeHandle, useMemo, useRef, useCallback, useState, useEffect } from 'react';
import {
  IonHeader,
  IonToolbar,
  IonButtons,
  IonButton,
  IonIcon,
  IonText,
  IonSearchbar,
} from '@ionic/react';
import {
  heart,
  heartOutline,
  libraryOutline,
  chevronBack,
  chevronForward,
  chevronUp,
  chevronDown,
} from 'ionicons/icons';
import { useTranslation } from 'react-i18next';
import { MdxGroupIndex, MdxProfile, TargetInfo } from '../types';
import { INVALID_PROFILE_ID, INVALID_ENTRY_NO } from '../utils/mdxUrlParser';
import { getIconUrl } from '../utils/iframeTools/mdxHtmlTools';
import { HIGHLIGHT_CHANGED_EVENT } from '../utils/iframeTools/highlight';
import { useFavoritesStore } from '../store';
import { EntriesView } from '../components/EntriesView';
import { TabContainer, TabItem, TabContentRenderer } from '../components/TabContainer';
import ProfileListMenu from '../components/ProfileListMenu';
import { PositionInput } from '../components/PositionInput';
import { useSearchStore } from '../store/useSearchStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { getEntrySizes } from '../api/search';
import { DictInfo, getDictPath, sortGroups } from '../utils/dictSort';

// A page with a magnifying glass, to tell it from the search for words
const findInPageIcon = 'data:image/svg+xml;utf8,'
  + '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" class="ionicon">'
  + '<g fill="none" stroke="currentColor" stroke-width="32" stroke-linecap="round" stroke-linejoin="round">'
  + '<path d="M208 464H128a48 48 0 01-48-48V96a48 48 0 0148-48h160l128 128v48M288 48v128h128M144 240h96M144 320h56"/>'
  + '<circle cx="328" cy="344" r="80"/><path d="M386 402l70 70"/></g></svg>';

/**
 * ContentView - Combined Component
 * 
 * Handles content display with tabs, in-page search, and navigation.
 * All state is managed internally with props for initial values.
 */

export interface ContentViewProps {
  mdxGroupIndexes?: MdxGroupIndex[];
  targetInfo?: TargetInfo;
  initialHighlight?: string;
}

export interface ContentViewRef {
  focus: () => void;
  blur: () => void;
  isInputFocused: () => boolean;
}

export const ContentView = forwardRef<ContentViewRef, ContentViewProps>(({
  mdxGroupIndexes,
  targetInfo = {
    profile_id: INVALID_PROFILE_ID,
    entry_no: INVALID_ENTRY_NO,
    fragment: '',
  },
  initialHighlight = '',
}, ref) => {
  const { t } = useTranslation();
  
  // Refs
  const entriesViewRefs = useRef<Map<string, React.RefObject<any>>>(new Map());
  const searchBarRef = useRef<HTMLIonSearchbarElement>(null);
  const tabContainerRef = useRef<any>(null);
  
  // State
  // groups: source, sorted; sizes: only when sorted by size
  const [shown, setShown] = useState<{ source: MdxGroupIndex[]; groups: MdxGroupIndex[]; sizes?: Map<number, number> }>({ source: [], groups: [] });
  const currentMdxGroupIndexes = shown.groups;
  const dictSort = useSettingsStore((state) => state.dictSort);
  const [activeTabId, setActiveTabId] = useState('');
  const [profileMenuAnchorEl, setProfileMenuAnchorEl] = useState<HTMLElement | null>(null);
  const [inPageSearchTerm, setInPageSearchTerm] = useState('');
  const [inPageSearchOpen, setInPageSearchOpen] = useState(false);
  const toolbarRef = useRef<HTMLIonToolbarElement>(null);
  const [highlight, setHighlight] = useState('');
  const [showFavoriteButton, setShowFavoriteButton] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [hasNextMatchAvailable, setHasNextMatchAvailable] = useState(false);
  const [hasPrevMatchAvailable, setHasPrevMatchAvailable] = useState(false);
  
  const dbProfile = useSearchStore((state) => state.currentProfile);
  const headerTitles = useSearchStore((state) => state.headerTitles);
  const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite);
  const checkIsFavorited = useFavoritesStore((state) => state.isFavorited);
  
  // Update highlight when initialHighlight changes
  useEffect(() => {
    if (initialHighlight !== undefined && initialHighlight !== highlight) {
      setHighlight(initialHighlight);
    }
  }, [initialHighlight]);
  
  // Control button visibility based on content availability
  useEffect(() => {
    if (shown.source.length > 0) {
      setShowFavoriteButton(true);
      
      // Check if current entry is favorited
      if (dbProfile && shown.source[0]?.indexes[0]) {
        const keyword = shown.source[0].indexes[0].key;
        const profileId = dbProfile.profileId;
        const favorited = checkIsFavorited(keyword, profileId);
        setIsFavorited(favorited);
      }
    } else {
      setShowFavoriteButton(false);
    }
  }, [shown.source, dbProfile, checkIsFavorited]);
  
  // Helper function to get title for a profile
  const getProfile = useCallback((profileId: number): MdxProfile | undefined => {
    if (dbProfile) {
      if (dbProfile.profileId === profileId) {
        return dbProfile;
      } else if (dbProfile.profiles) {
        return dbProfile.profiles.find((p: MdxProfile) => p.profileId === profileId);
      }
    }
    return undefined;
  }, [dbProfile]);

  const getDictInfo = useCallback((group: MdxGroupIndex, sizes?: Map<number, number>): DictInfo => {
    const profile = getProfile(group.profile_id);
    const fileName = profile?.title ?? '';
    return {
      title: headerTitles[group.profile_id] ?? fileName,
      fileName,
      path: getDictPath(profile),
      entry: group.indexes[0]?.key ?? '',
      size: sizes?.get(group.profile_id),
    };
  }, [getProfile, headerTitles]);

  // Sort the dictionaries of the entry. They are only shown once sorted, so that the first one is
  // the right one from the start.
  useEffect(() => {
    const source = mdxGroupIndexes ?? [];
    const show = (sizes?: Map<number, number>) =>
      setShown({ source, sizes, groups: sortGroups(source, dictSort, (group) => getDictInfo(group, sizes)) });
    if (dictSort.by !== 'size' || source.length < 2) {
      show();
      return;
    }
    let current = true;
    const indexes = source.flatMap((group) => group.indexes);
    getEntrySizes(indexes).catch((error) => {
      console.error('Failed to get the entry sizes:', error);
      return [] as number[];
    }).then((list) => {
      if (!current) return;
      const sizes = new Map<number, number>();
      indexes.forEach((index, i) => sizes.set(index.profile_id, (sizes.get(index.profile_id) ?? 0) + (list[i] ?? 0)));
      show(sizes);
    });
    return () => { current = false; };
  }, [mdxGroupIndexes, dictSort, getDictInfo]);

  // Handle target parameters after content is displayed, but not again when it is only sorted anew
  const handledTarget = useRef<{ source?: MdxGroupIndex[]; targetInfo?: TargetInfo }>({});
  useEffect(() => {
    if (currentMdxGroupIndexes.length === 0 || shown.source !== mdxGroupIndexes) return;
    if (handledTarget.current.source === shown.source && handledTarget.current.targetInfo === targetInfo) return;
    handledTarget.current = { source: shown.source, targetInfo };

    if (targetInfo.profile_id !== INVALID_PROFILE_ID) {
      const targetTabId = targetInfo.profile_id.toString();
      const targetTab = currentMdxGroupIndexes.find(group => group.profile_id === targetInfo.profile_id);
      
      if (targetTab) {
        setTimeout(() => {
          if (tabContainerRef.current) {
            tabContainerRef.current.setActiveTab(targetTabId);
          }
          
          if (targetInfo.entry_no !== INVALID_ENTRY_NO) {
            setTimeout(() => {
              const entriesViewRef = entriesViewRefs.current.get(targetTabId);
              if (entriesViewRef?.current) {
                const targetIndex = targetTab.indexes.find(index => index.entry_no === targetInfo.entry_no);
                if (targetIndex) {
                  entriesViewRef.current.scrollToKey(targetIndex.key);
                }
              }
            }, 200);
          }
        }, 100);
      }
    }
  }, [shown, mdxGroupIndexes, targetInfo]);

  useEffect(() => {
    let tabId = tabContainerRef.current?.getActiveTab()?.id;
    if (tabId) {
      let entriesViewRef = entriesViewRefs.current.get(tabId);
      if (entriesViewRef && entriesViewRef.current) {
        entriesViewRef.current.setHighlight(highlight || '');
      }
    }
  }, [highlight, entriesViewRefs, tabContainerRef]);
  
  // Update match navigation button states
  const updateMatchNavigationStates = useCallback(() => {
    const tabId = tabContainerRef.current?.getActiveTab()?.id;
    if (!tabId) {
      setHasNextMatchAvailable(false);
      setHasPrevMatchAvailable(false);
      return;
    }

    const entriesViewRef = entriesViewRefs.current.get(tabId);
    if (entriesViewRef?.current) {
      const hasNext = entriesViewRef.current.hasNextMatch?.() ?? false;
      const hasPrev = entriesViewRef.current.hasPrevMatch?.() ?? false;
      setHasNextMatchAvailable(hasNext);
      setHasPrevMatchAvailable(hasPrev);
    } else {
      setHasNextMatchAvailable(false);
      setHasPrevMatchAvailable(false);
    }
  }, []);

  // An entry is highlighted when it has loaded, which may be long after switching to its tab
  useEffect(() => {
    window.addEventListener(HIGHLIGHT_CHANGED_EVENT, updateMatchNavigationStates);
    return () => window.removeEventListener(HIGHLIGHT_CHANGED_EVENT, updateMatchNavigationStates);
  }, [updateMatchNavigationStates]);

  const handleTabChange = useCallback((tabId: string, _tabItem: any) => {
    setActiveTabId(tabId);
    // Update match navigation states when tab changes
    setTimeout(() => {
      updateMatchNavigationStates();
    }, 100);
  }, [updateMatchNavigationStates]);

  const handleInPageSearchChange = useCallback((event: CustomEvent) => {
    const newValue = event.detail.value || '';
    setInPageSearchTerm(newValue);
  }, []);

  const handleInPageSearch = useCallback(() => {
    setHighlight(inPageSearchTerm);
    // Update navigation states after highlight completes
    // Use a short delay to allow highlight process to complete
    setTimeout(() => {
      updateMatchNavigationStates();
    }, 150);
  }, [inPageSearchTerm, updateMatchNavigationStates]);

  const handleInPageSearchClear = useCallback(() => {
    setInPageSearchTerm('');
    setHighlight('');
    setHasNextMatchAvailable(false);
    setHasPrevMatchAvailable(false);
  }, []);

  const handleInPageSearchOpen = useCallback(async () => {
    setInPageSearchOpen(true);
    // The field only exists after the next render
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await searchBarRef.current?.setFocus();
  }, []);

  // Back to the icon when the field is left empty
  const handleInPageSearchBlur = useCallback(() => {
    // The clear button takes the focus for a moment
    setTimeout(() => {
      const searchBar = searchBarRef.current;
      if (searchBar && !searchBar.value && !searchBar.contains(document.activeElement)) {
        setInPageSearchOpen(false);
      }
    }, 200);
  }, []);

  const handleInPageSearchKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      handleInPageSearchClear();
      setInPageSearchOpen(false);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      handleInPageSearch();
    }
  }, [handleInPageSearch, handleInPageSearchClear]);

  const handlePrevMatch = useCallback(() => {
    const tabId = tabContainerRef.current?.getActiveTab()?.id;
    if (!tabId) return;

    const entriesViewRef = entriesViewRefs.current.get(tabId);
    if (entriesViewRef?.current?.scrollToPrevMatch) {
      entriesViewRef.current.scrollToPrevMatch();
      // Update button states immediately after navigation
      // Use requestAnimationFrame to ensure DOM has updated
      requestAnimationFrame(() => {
        updateMatchNavigationStates();
      });
    }
  }, [updateMatchNavigationStates]);

  const handleNextMatch = useCallback(() => {
    const tabId = tabContainerRef.current?.getActiveTab()?.id;
    if (!tabId) return;

    const entriesViewRef = entriesViewRefs.current.get(tabId);
    if (entriesViewRef?.current?.scrollToNextMatch) {
      entriesViewRef.current.scrollToNextMatch();
      // Update button states immediately after navigation
      // Use requestAnimationFrame to ensure DOM has updated
      requestAnimationFrame(() => {
        updateMatchNavigationStates();
      });
    }
  }, [updateMatchNavigationStates]);

  const handleFavoriteToggle = useCallback(async () => {
    if (shown.source.length > 0 && dbProfile) {
      const firstEntry = shown.source[0].indexes[0];
      const keyword = firstEntry.key;
      const profileId = dbProfile.profileId;
      const profileName = dbProfile.title;      
      
      try {
        const added = await toggleFavorite(keyword, shown.source, profileId, profileName);
        setIsFavorited(added ?? false);
      } catch (error) {
        console.error('Failed to toggle favorite:', error);
      }
    }
  }, [shown.source, dbProfile, toggleFavorite]);

  // Title of the dictionary shown: the one written in it, else the name of its file
  const dictFileName = getProfile(Number(activeTabId))?.title ?? '';
  const dictTitle = headerTitles[Number(activeTabId)] ?? dictFileName;

  // Create tabs from currentMdxGroupIndexes
  const tabs = useMemo(() => {
    return currentMdxGroupIndexes.map(group => {
      const profile = getProfile(group.profile_id);
      const { title, fileName } = getDictInfo(group);
      const label = dictSort.by === 'title' ? title : fileName;
      return {
        id: group.profile_id.toString(),
        title: label,
        tooltip: title === fileName ? title : `${title}\n${fileName}.mdx`,
        icon_url: profile ? getIconUrl(profile.profileId) : undefined,
        data: group
      };
    });
  }, [currentMdxGroupIndexes, getProfile, getDictInfo, dictSort.by]);

  const dictPosition = Math.max(0, currentMdxGroupIndexes.findIndex((group) => group.profile_id.toString() === activeTabId)) + 1;

  // Create profiles array for ProfileListMenu
  const profiles: MdxProfile[] = useMemo(() => {
    return currentMdxGroupIndexes.map(group => {
      const profile = getProfile(group.profile_id);
      if (profile) {
        return profile;
      }else{
        return {
          title: `Unknown Profile: ${group.profile_id}`,
          description: `Unknown Profile ${group.profile_id}`,
          url: ``,
          disabled: false,
          profileId: group.profile_id,
          options: {
            fontFilePath: '',
          },
          isFtsEnabled: false,
        };
      }
    });
  }, [currentMdxGroupIndexes, getProfile]);

  // Get current active tab ID
  const getActiveTabId = useCallback((): string | undefined => {
    if (!tabContainerRef.current) return undefined;
    const activeTab = tabContainerRef.current.getActiveTab();
    return activeTab?.id;
  }, []);

  // Content renderer for TabContainer
  const renderTabContent: TabContentRenderer = useCallback((tabItem) => {
    const group = tabItem.data;
    const tabId = tabItem.id;
    
    // Create or get ref for this EntriesView
    if (!entriesViewRefs.current.has(tabId)) {
      entriesViewRefs.current.set(tabId, React.createRef());
    }
    const entriesViewRef = entriesViewRefs.current.get(tabId)!;
    
    return (
      <EntriesView
        ref={entriesViewRef}
        indexes={group.indexes}
        targetInfo={group.profile_id === targetInfo.profile_id ? targetInfo : undefined}
        highlight={highlight || undefined}
      />
    );
  }, [targetInfo, highlight]);

  // Expose imperative methods through ref
  useImperativeHandle(ref, () => ({
    focus: () => {
      const contentArea = document.querySelector('[data-testid="content-view"]');
      if (contentArea) {
        (contentArea as HTMLElement).focus();
      }
    },
    blur: () => {
      const contentArea = document.querySelector('[data-testid="content-view"]');
      if (contentArea) {
        (contentArea as HTMLElement).blur();
      }
    },
    isInputFocused: () => {
      const activeElement = document.activeElement;
      return activeElement instanceof HTMLInputElement && (toolbarRef.current?.contains(activeElement) ?? false);
    }
  }), []);

  // Show placeholder if no mdx group indexes
  if (!currentMdxGroupIndexes.length) {
    return (
      <div style={{ 
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        textAlign: 'center',
        padding: '40px',
        backgroundColor: 'var(--ion-background-color)'
      }}>
        <IonText>
          <h2 style={{ marginBottom: '8px' }}>{t('Select an entry')}</h2>
        </IonText>
        <IonText color="medium">
          <p>{t('Select an entry from the list to view details')}</p>
        </IonText>
      </div>
    );
  }

  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column',
      height: '100%',
      overflow: 'hidden',
      backgroundColor: 'var(--ion-background-color)'
    }}>
      {/* Top toolbar */}
      <IonHeader className="ion-no-border">
        <IonToolbar ref={toolbarRef} style={{ '--min-height': '40px' }}>
          <div
            data-testid="dictionary-title"
            title={dictTitle === dictFileName ? dictTitle : `${dictTitle}\n${dictFileName}.mdx`}
            style={{
              padding: '0 12px',
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {dictTitle}
          </div>
          <IonButtons slot="end" style={{ gap: '4px' }}>
            {/* In-page search; the match buttons take their space from the search bar, so nothing moves while typing */}
            {!inPageSearchOpen && !inPageSearchTerm ? (
              <IonButton
                fill="clear"
                size="small"
                onClick={handleInPageSearchOpen}
                title={t('Find in this entry')}
              >
                <IonIcon slot="icon-only" icon={findInPageIcon} />
              </IonButton>
            ) : (
            <div style={{ width: '290px', display: 'flex', alignItems: 'center' }}>
              <IonSearchbar
                ref={searchBarRef}
                value={inPageSearchTerm}
                debounce={200}
                onIonInput={handleInPageSearchChange}
                onIonClear={handleInPageSearchClear}
                onIonBlur={handleInPageSearchBlur}
                onKeyDown={handleInPageSearchKeyDown}
                placeholder={t('In-page search...')}
                showClearButton="focus"
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '0',
                  display: 'flex',
                }}
              />
              {inPageSearchTerm && (
                <>
                  <IonButton
                    fill="clear"
                    size="small"
                    onClick={handlePrevMatch}
                    disabled={!hasPrevMatchAvailable}
                    title={t('Previous match')}
                  >
                    <IonIcon slot="icon-only" icon={chevronUp} />
                  </IonButton>
                  <IonButton
                    fill="clear"
                    size="small"
                    onClick={handleNextMatch}
                    disabled={!hasNextMatchAvailable}
                    title={t('Next match')}
                  >
                    <IonIcon slot="icon-only" icon={chevronDown} />
                  </IonButton>
                </>
              )}
            </div>
            )}
            {/* Previous dictionary, list of dictionaries, next dictionary */}
            {profiles.length > 1 && (
              <>
                <IonButton
                  fill="clear"
                  size="small"
                  onClick={() => tabContainerRef.current?.step(-1)}
                  title={t('Previous dictionary')}
                >
                  <IonIcon slot="icon-only" icon={chevronBack} />
                </IonButton>
                <IonButton
                  fill="clear"
                  size="small"
                  onClick={(e) => setProfileMenuAnchorEl(e.currentTarget as any)}
                  title={t('Switch dictionary')}
                >
                  <IonIcon slot="icon-only" icon={libraryOutline} />
                </IonButton>
                <PositionInput
                  position={dictPosition}
                  total={profiles.length}
                  title={t('Position among the dictionaries that have this entry. Type a number to jump.')}
                  onJump={(position) => tabContainerRef.current?.setActiveTab(profiles[position - 1].profileId.toString())}
                />
                <IonButton
                  fill="clear"
                  size="small"
                  onClick={() => tabContainerRef.current?.step(1)}
                  title={t('Next dictionary')}
                >
                  <IonIcon slot="icon-only" icon={chevronForward} />
                </IonButton>
              </>
            )}
            
            {/* Profile Menu */}
            <ProfileListMenu
              profiles={profiles}
              infos={currentMdxGroupIndexes.map((group) => getDictInfo(group, shown.sizes))}
              activeProfileId={getActiveTabId() ? parseInt(getActiveTabId()!) : 0}
              onProfileSelect={(profileId) => {
                if (tabContainerRef.current) {
                  tabContainerRef.current.setActiveTab(profileId.toString());
                }
                setProfileMenuAnchorEl(null);
              }}
              anchorEl={profileMenuAnchorEl}
              open={Boolean(profileMenuAnchorEl)}
              onClose={() => setProfileMenuAnchorEl(null)}
            />
            
            {/* Pronunciation button */}
            {/* <IonButton
              fill="clear"
              size="small"
              onClick={handlePronunciation}
              disabled={!showPronunciationButton}
              title={t('Pronunciation')}
            >
              <IonIcon slot="icon-only" icon={volumeHighOutline} />
            </IonButton> */}
            
            {/* Favorite button */}
            <IonButton
              fill="clear"
              size="small"
              onClick={handleFavoriteToggle}
              disabled={!showFavoriteButton}
              title={isFavorited 
                ? t('Remove from favorites')
                : t('Add to favorites')
              }
            >
              <IonIcon slot="icon-only" icon={isFavorited ? heart : heartOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      {/* Content area with TabContainer */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <TabContainer
          ref={tabContainerRef}
          tabs={tabs as TabItem[]}
          contentRenderer={renderTabContent}
          onTabChange={handleTabChange}
          tabPosition="bottom"
        />
      </div>
    </div>
  );
});

ContentView.displayName = 'ContentView';
