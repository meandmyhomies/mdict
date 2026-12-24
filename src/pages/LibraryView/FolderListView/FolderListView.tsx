import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonText } from '@ionic/react';
import { closeOutline, folderOutline } from 'ionicons/icons';
import { useTranslation } from 'react-i18next';

/**
 * FolderListView
 *
 * Lists the folders that are scanned for dictionaries (subfolders included).
 */

export interface FolderListViewProps {
  folders: string[];
  disabled?: boolean;
  onAdd: () => void;
  onRemove: (folder: string) => void;
}

export const FolderListView: React.FC<FolderListViewProps> = ({ folders, disabled, onAdd, onRemove }) => {
  const { t } = useTranslation();

  if (folders.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '48px 24px' }}>
        <IonIcon icon={folderOutline} color="medium" style={{ fontSize: '48px', opacity: 0.3 }} />
        <IonText color="medium">
          <p>{t('Add the folders that contain your dictionaries. Subfolders are included.')}</p>
        </IonText>
        <IonButton onClick={onAdd} disabled={disabled}>{t('Add folders')}</IonButton>
      </div>
    );
  }

  return (
    <IonList>
      {folders.map(folder => (
        <IonItem key={folder}>
          <IonIcon slot="start" icon={folderOutline} />
          <IonLabel className="ion-text-wrap">{folder}</IonLabel>
          <IonButton
            slot="end"
            fill="clear"
            color="medium"
            disabled={disabled}
            aria-label={`${t('Remove folder')} ${folder}`}
            title={t('Remove folder')}
            onClick={() => onRemove(folder)}
          >
            <IonIcon slot="icon-only" icon={closeOutline} />
          </IonButton>
        </IonItem>
      ))}
    </IonList>
  );
};
