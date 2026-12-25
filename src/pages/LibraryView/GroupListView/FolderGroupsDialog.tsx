import { useEffect, useState } from 'react';
import { IonButton, IonButtons, IonContent, IonHeader, IonModal, IonText, IonTitle, IonToolbar } from '@ionic/react';
import { useTranslation } from 'react-i18next';
import { FolderGroupPreview, previewFolderGroups } from '../../../api/library';

/**
 * FolderGroupsDialog
 *
 * Choose for every dictionary folder how many levels of subfolders become groups, with a preview.
 */

export interface FolderGroupsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (depths: Record<string, number>) => void;
}

const OFF = -1;

export const FolderGroupsDialog: React.FC<FolderGroupsDialogProps> = ({ isOpen, onClose, onApply }) => {
  const { t } = useTranslation();
  const [folders, setFolders] = useState<FolderGroupPreview[] | null>(null);
  const [depths, setDepths] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!isOpen) return;
    setFolders(null);
    previewFolderGroups().then((list) => {
      // A folder may have lost levels since
      setDepths(Object.fromEntries(list.map((f) => [f.folder, f.depth === null ? OFF : Math.min(f.depth, f.levels.length - 1)])));
      setFolders(list);
    }).catch((error) => {
      console.error('Failed to get the folder groups:', error);
      setFolders([]);
    });
  }, [isOpen]);

  const handleApply = () => {
    onApply(Object.fromEntries(Object.entries(depths).filter(([, depth]) => depth !== OFF)));
    onClose();
  };

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose} style={{ '--width': 'min(640px, 95vw)', '--height': 'min(640px, 90vh)' }}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{t('Group by folder')}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={onClose}>{t('Cancel')}</IonButton>
            <IonButton strong color="primary" onClick={handleApply} disabled={!folders?.length}>{t('Apply')}</IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <IonText color="medium">
          <p style={{ marginTop: 0 }}>
            {t('Choose how many levels of subfolders become groups. Dictionaries further down go into the group above them. The groups follow the folders whenever the library is refreshed.')}
          </p>
        </IonText>
        {folders?.length === 0 && <p>{t('No dictionaries found in your folders')}</p>}
        {folders?.map(({ folder, levels }) => {
          const depth = depths[folder] ?? OFF;
          return (
            <section key={folder} style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <strong style={{ flex: 1, overflowWrap: 'anywhere' }}>{folder}</strong>
                <select
                  aria-label={folder}
                  value={depth}
                  onChange={(e) => setDepths({ ...depths, [folder]: Number(e.target.value) })}
                  style={{
                    padding: '6px',
                    borderRadius: '4px',
                    border: '1px solid var(--ion-color-step-200, #ccc)',
                    background: 'var(--ion-background-color)',
                    color: 'var(--ion-text-color)',
                    font: 'inherit',
                    fontSize: '14px',
                  }}
                >
                  <option value={OFF}>{t('Do not group')}</option>
                  {levels.map((groups, level) => (
                    <option key={level} value={level}>
                      {level === 0
                        ? t('Whole folder (1 group)')
                        : t('Down to level {{level}} (groups: {{groups}})', { level, groups: groups.length })}
                    </option>
                  ))}
                </select>
              </div>
              {depth !== OFF && (
                <ul style={{ margin: '8px 0 0', paddingLeft: '20px', maxHeight: '240px', overflowY: 'auto', fontSize: '13px' }}>
                  {levels[depth]?.map(({ title, count }) => (
                    <li key={title}>{title} <span style={{ color: 'var(--ion-color-medium)' }}>({count})</span></li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </IonContent>
    </IonModal>
  );
};
