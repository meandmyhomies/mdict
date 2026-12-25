import React, { useRef } from 'react';
import { IonPopover, IonList, IonItem, IonLabel, IonAvatar, IonButton, IonIcon } from '@ionic/react';
import { arrowDownOutline, arrowUpOutline, bookOutline } from 'ionicons/icons';
import { useTranslation } from 'react-i18next';

import { MdxProfile } from '../types';
import { DictSortKey, useSettingsStore } from '../store/useSettingsStore';
import { DictInfo, formatSize } from '../utils/dictSort';
import { getIconUrl } from '../utils/iframeTools/mdxHtmlTools';

interface ProfileListMenuProps {
  profiles: MdxProfile[];
  /** Same order as profiles */
  infos: DictInfo[];
  activeProfileId: number;
  onProfileSelect: (profileId: number) => void;
  anchorEl: HTMLElement | null;
  open: boolean;
  onClose: () => void;
}

const SORT_KEYS: [DictSortKey, string][] = [
  ['library', 'Library order'],
  ['title', 'Dictionary title'],
  ['fileName', 'File name'],
  ['path', 'Full path'],
  ['size', 'Entry size'],
  ['entry', 'Entry, alphabetical'],
];

// Second line of a dictionary: what the list is sorted by
function getDetail(info: DictInfo, by: DictSortKey): string {
  switch (by) {
    case 'path': return info.path;
    case 'size': return info.size === undefined ? '' : formatSize(info.size);
    case 'entry': return info.entry;
    default: return info.title === info.fileName ? '' : `${info.fileName}.mdx`;
  }
}

/**
 * ProfileListMenu Component
 * 
 * A dropdown menu component that displays a list of profiles (dictionaries).
 * Uses Ionic Popover component for consistent behavior.
 * This component only handles the menu rendering - the trigger button
 * should be managed by the parent component.
 * 
 * @example
 * ```tsx
 * <ProfileListMenu
 *   profiles={profiles}
 *   activeProfileId={currentProfileId}
 *   onProfileSelect={(profileId) => handleProfileChange(profileId)}
 *   anchorEl={anchorEl}
 *   open={open}
 *   onClose={() => setAnchorEl(null)}
 * />
 * ```
 */
export const ProfileListMenu: React.FC<ProfileListMenuProps> = ({
  profiles,
  infos,
  activeProfileId,
  onProfileSelect,
  anchorEl,
  open,
  onClose,
}) => {
  const { t } = useTranslation();
  const dictSort = useSettingsStore((state) => state.dictSort);
  const setDictSort = useSettingsStore((state) => state.setDictSort);
  const activeItemRef = useRef<HTMLIonItemElement>(null);

  const handleProfileSelect = (profileId: number) => {
    onProfileSelect(profileId);
    onClose();
  };

  // Don't render menu if there are no profiles or only one profile
  if (!profiles.length || profiles.length <= 1) {
    return null;
  }

  return (
    <IonPopover
      isOpen={open}
      event={anchorEl ? { target: anchorEl } as any : undefined}
      onDidPresent={() => activeItemRef.current?.scrollIntoView({ block: 'center' })}
      onDidDismiss={onClose}
      side="bottom"
      alignment="end"
      style={{
        '--width': '440px',
        '--max-width': '90vw',
        '--max-height': '400px',
      }}
    >
      {/* Header */}
      <div style={{
        padding: '8px 16px',
        borderBottom: '1px solid var(--ion-color-step-150)',
        backgroundColor: 'var(--ion-color-step-50, #f9f9f9)',
        position: 'sticky',
        top: 0,
        zIndex: 2,
      }}>
        <div style={{
          color: 'var(--ion-color-medium)',
          fontSize: '13px',
          fontWeight: 500
        }}>
          {t('Select Dictionary ({{count}} total)', { count: profiles.length })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px', fontSize: '13px' }}>
          <label htmlFor="dict-sort">{t('Sort by')}</label>
          <select
            id="dict-sort"
            value={dictSort.by}
            onChange={(e) => setDictSort({ ...dictSort, by: e.target.value as DictSortKey })}
            style={{
              flex: 1,
              minWidth: 0,
              padding: '4px',
              borderRadius: '4px',
              border: '1px solid var(--ion-color-step-200, #ccc)',
              background: 'var(--ion-background-color)',
              color: 'var(--ion-text-color)',
              font: 'inherit',
            }}
          >
            {SORT_KEYS.map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
          </select>
          <IonButton
            fill="clear"
            size="small"
            title={dictSort.descending ? t('Descending') : t('Ascending')}
            onClick={() => setDictSort({ ...dictSort, descending: !dictSort.descending })}
          >
            <IonIcon slot="icon-only" icon={dictSort.descending ? arrowDownOutline : arrowUpOutline} />
          </IonButton>
        </div>
      </div>

      {/* Profile list */}
      <IonList lines="none" style={{ padding: 0 }}>
        {profiles.map((profile, index) => {
          const isActive = profile.profileId === activeProfileId;
          const info = infos[index];
          const detail = info ? getDetail(info, dictSort.by) : '';

          return (
            <IonItem
              key={profile.profileId}
              ref={isActive ? activeItemRef : undefined}
              title={info?.path}
              button
              detail={false}
              onClick={() => handleProfileSelect(profile.profileId)}
              color={isActive ? 'light' : undefined}
              style={{
                '--padding-start': '16px',
                '--padding-end': '16px',
                '--min-height': '40px',
                height: 'auto',
              }}
            >
              <IonAvatar slot="start" style={{ width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img
                  src={getIconUrl(profile.profileId)}
                  onError={(e) => {
                    // Fallback to icon if image fails to load
                    e.currentTarget.style.display = 'none';
                    e.currentTarget.parentElement!.innerHTML = `
                      <ion-icon icon="${bookOutline}" style="align-items: center; font-size: 24px; color: ${profile.disabled ? 'var(--ion-color-medium)' : 'var(--ion-color-primary)'}"></ion-icon>
                    `;
                  }}
                />
              </IonAvatar>

              <IonLabel>
                <div style={{
                  fontWeight: isActive ? 600 : 400,
                  color: isActive ? 'var(--ion-color-primary)' : 'var(--ion-color-step-850)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  fontSize: '14px'
                }}>
                  {info?.title || profile.title}
                </div>
                {detail && (
                  <div style={{
                    color: 'var(--ion-color-medium)',
                    fontSize: '12px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    // A path is cut at its start: its end tells the dictionaries apart
                    ...(dictSort.by === 'path' ? { direction: 'rtl', textAlign: 'left' } : {}),
                  }}>
                    <bdi>{detail}</bdi>
                  </div>
                )}
              </IonLabel>

              {isActive && (
                <div slot="end" style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--ion-color-primary)',
                }} />
              )}
            </IonItem>
          );
        })}
      </IonList>
    </IonPopover>
  );
};

export default ProfileListMenu;
