import { useState, useEffect, useCallback, useRef } from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButton,
  IonButtons,
  IonIcon,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonAlert,
} from '@ionic/react';
import {
  refreshOutline,
  addOutline,
  folderOpenOutline,
} from 'ionicons/icons';
import { useTranslation } from 'react-i18next';
import { LibraryViewMode, MdxProfile } from '../../types';
import { ProfileListView } from './ProfileListView';
import { FolderGroupsDialog, GroupListView } from './GroupListView';
import { GroupEditView } from './GroupEditView';
import { FolderListView } from './FolderListView';
import { LibraryProgress } from './LibraryProgress';
import { useLibraryStore, useSearchStore, useSettingsStore } from '../../store';
import { selectDirectories } from '../../api/config';

/**
 * LibraryView - Combined Component
 * 
 * Library management page with databases, groups and folders views.
 * Handles view mode switching, group and folder management, and library refresh.
 */

export interface LibraryViewProps {
  className?: string;
  onSelectLibrary?: (profileId: number) => void;
}

interface SegmentControlProps {
  options: Array<{ value: LibraryViewMode; label: string }>; 
  value: LibraryViewMode;
  onChange: (value: LibraryViewMode) => void;
}

const SegmentControl: React.FC<SegmentControlProps> = ({ options, value, onChange }) => {
  return (
    <IonSegment 
      value={value} 
      onIonChange={(e) => onChange(e.detail.value as LibraryViewMode)}
    >
      {options.map((option) => (
        <IonSegmentButton key={option.value} value={option.value}>
          <IonLabel>{option.label}</IonLabel>
        </IonSegmentButton>
      ))}
    </IonSegment>
  );
};

export const LibraryView: React.FC<LibraryViewProps> = ({
  className,
  onSelectLibrary
}) => {
  const { t } = useTranslation();
  
  // State
  const [viewMode, setViewMode] = useState<LibraryViewMode>('databases');
  const {loading, progress} = useLibraryStore();
  const {refreshLibrary, createGroup, setFolderGroupDepths} = useLibraryStore();
  const [folderGroupsOpen, setFolderGroupsOpen] = useState(false);
  const {getGroup} = useLibraryStore();
  const folders = useSettingsStore(state => state.globalSettings.extraLibSearchPaths);
  const setFolders = useSettingsStore(state => state.setExtraLibSearchPaths);
  const initSearch = useSearchStore(state => state.init);

  const [error, setError] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<MdxProfile | null>(null);
  const errorTimeoutRef = useRef<number | null>(null);
  
  // Set error with auto-clear
  const setErrorWithTimeout = useCallback((errorMessage: string) => {
    if (errorTimeoutRef.current) {
      window.clearTimeout(errorTimeoutRef.current);
    }
    
    setError(errorMessage);
    
    const timeout = window.setTimeout(() => {
      setError(null);
      errorTimeoutRef.current = null;
    }, 5000);
    
    errorTimeoutRef.current = timeout;
  }, []);
      
  
  // Handle group edit
  const handleGroupEdit = useCallback(async (profileId: number) => {
    try {
      let group = getGroup(profileId);  
      if (group) {
        setSelectedGroup(group);
      } else {
        setErrorWithTimeout(t('Dictionary group does not exist'));
      }
    } catch (err) {
      console.error('Failed to get group:', err);
      setErrorWithTimeout(t('Failed to get dictionary group') + (err as Error).message);
    }
  }, [getGroup, setErrorWithTimeout, setSelectedGroup]);
  
  // Handle back to groups
  const handleBackToGroups = useCallback(() => {
    setSelectedGroup(null);
  }, []);
      
  // Handle create group
  const handleCreateGroup = useCallback(async () => {
    try {
      await createGroup(t('New Dictionary Group'));
    } catch (err) {
      console.error('Failed to create group:', err);
    }
  }, [createGroup, t]);
    
  // Rescan the folders; the search view holds results of the old library, so reset it
  const handleRefresh = useCallback(async () => {
    await refreshLibrary();
    await initSearch();
  }, [refreshLibrary, initSearch]);

  // The open group may have changed or be gone, so the search view starts anew
  const handleFolderGroups = useCallback(async (depths: Record<string, number>) => {
    await setFolderGroupDepths(depths);
    await initSearch();
  }, [setFolderGroupDepths, initSearch]);

  const handleAddFolders = useCallback(async () => {
    try {
      const paths = [...folders];
      for (const path of await selectDirectories(t('Add folders'))) {
        if (!paths.some(p => p.toLowerCase() === path.toLowerCase())) paths.push(path);
      }
      if (paths.length > folders.length) {
        await setFolders(paths);
        await handleRefresh();
      }
    } catch (err) {
      console.error('Failed to add dictionary folders:', err);
    }
  }, [folders, setFolders, handleRefresh, t]);

  const handleRemoveFolder = useCallback(async (folder: string) => {
    await setFolders(folders.filter(p => p !== folder));
    await handleRefresh();
  }, [folders, setFolders, handleRefresh]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (errorTimeoutRef.current) {
        window.clearTimeout(errorTimeoutRef.current);
      }
    };
  }, []);
  
  // If a group is selected, show the GroupEditView
  if (selectedGroup) {
    return (
      <GroupEditView
        group={selectedGroup}
        onBack={handleBackToGroups}
        onSelectProfile={onSelectLibrary}
      />
    );
  }
  
  return (
    <IonPage className={className}>
      {/* Top toolbar */}
      <IonHeader>
        <IonToolbar>
          <IonTitle>{t('Dictionary Management')}</IonTitle>
          <IonButtons slot="end">
            {loading || progress ? (
              <LibraryProgress />
            ) : (
              <IonButton onClick={handleRefresh}>
                <IonIcon slot="icon-only" icon={refreshOutline} />
              </IonButton>
            )}
            {viewMode === 'groups' && (
              <>
                <IonButton onClick={() => setFolderGroupsOpen(true)} disabled={loading} aria-label={t('Group by folder')} title={t('Group by folder')}>
                  <IonIcon slot="icon-only" icon={folderOpenOutline} />
                </IonButton>
                <IonButton onClick={handleCreateGroup} aria-label={t('New Dictionary Group')} title={t('New Dictionary Group')}>
                  <IonIcon slot="icon-only" icon={addOutline} />
                </IonButton>
              </>
            )}
            {viewMode === 'folders' && (
              <IonButton onClick={handleAddFolders} disabled={loading} aria-label={t('Add folders')} title={t('Add folders')}>
                <IonIcon slot="icon-only" icon={addOutline} />
              </IonButton>
            )}
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      {/* Content area */}
      <IonContent>
        <div style={{ padding: '16px' }}>
          {/* Segment Control */}
          <div style={{ marginBottom: '16px' }}>
            <SegmentControl
              options={[
                { value: 'databases', label: t('Databases') },
                { value: 'groups', label: t('Groups') },
                { value: 'folders', label: t('Folders') }
              ]}
              value={viewMode}
              onChange={setViewMode}
            />
          </div>
          
          {/* Error Alert */}
          {error && (
            <IonAlert
              isOpen={true}
              header={t('Error')}
              message={error}
              buttons={[t('OK')]}
              onDidDismiss={() => setError(null)}
            />
          )}

          {/* List View Container */}
          <div style={{ minHeight: 0 }}>
            {viewMode === 'databases' ? (
              <ProfileListView
                parentGroupId={1}
                onSelectProfile={onSelectLibrary}
                isEditMode={false}
              />
            ) : viewMode === 'folders' ? (
              <FolderListView
                folders={folders}
                disabled={loading}
                onAdd={handleAddFolders}
                onRemove={handleRemoveFolder}
              />
            ) : (
              <GroupListView
                onSelectGroup={onSelectLibrary}
                onEditGroup={handleGroupEdit}
                onError={setErrorWithTimeout}
              />
            )}
          </div>
        </div>
        <FolderGroupsDialog
          isOpen={folderGroupsOpen}
          onClose={() => setFolderGroupsOpen(false)}
          onApply={handleFolderGroups}
        />
      </IonContent>
    </IonPage>
  );
};
