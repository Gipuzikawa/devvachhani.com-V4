import { useSyncExternalStore } from 'react';
import type { PreviewHeaderProps } from 'sanity/presentation';

let entryFailed = false;
const listeners = new Set<() => void>();
const getEntryFailed = () => entryFailed;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function setPreviewEntryFailed(failed: boolean) {
  if (failed === entryFailed) return;
  entryFailed = failed;
  for (const listener of listeners) listener();
}

export function PreviewHeader(props: PreviewHeaderProps) {
  const failed = useSyncExternalStore(subscribe, getEntryFailed, getEntryFailed);
  const header = props.renderDefault({ ...props, canSharePreviewAccess: false });
  if (!failed) return header;

  return (
    <div style={{ width: '100%' }}>
      {header}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem' }}>
        <span role="alert">Draft preview could not start.</span>
        <button type="button" onClick={() => window.location.reload()}>Reload Studio</button>
      </div>
    </div>
  );
}
