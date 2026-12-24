import { useEffect, useState } from 'react';
import { IonSpinner } from '@ionic/react';
import { listen } from '@tauri-apps/api/event';
import { useTranslation } from 'react-i18next';

interface Progress {
  stage: 'scan' | 'open';
  current: number;
  total: number;
}

/**
 * Spinner shown while the library is busy. During a rescan the number inside is the count of
 * dictionaries found so far, then the count opened so far.
 */
export const LibraryProgress: React.FC = () => {
  const { t } = useTranslation();
  const [progress, setProgress] = useState<Progress | null>(null);

  useEffect(() => {
    const unlisten = listen<Progress>('library-progress', event => setProgress(event.payload));
    return () => {
      unlisten.then(stop => stop());
    };
  }, []);

  return (
    <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 8px' }}>
      {progress && (
        <span style={{ fontSize: '13px', color: 'var(--ion-color-medium)' }}>
          {progress.stage === 'scan'
            ? t('Finding dictionaries')
            : t('Opening {{total}} dictionaries', { total: progress.total })}
        </span>
      )}
      <div style={{ position: 'relative', width: '40px', height: '40px' }}>
        <IonSpinner name="crescent" style={{ width: '100%', height: '100%' }} />
        {progress && (
          <span
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '11px',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {progress.current}
          </span>
        )}
      </div>
    </div>
  );
};
