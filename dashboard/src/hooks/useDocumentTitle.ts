import { useEffect } from 'react';

const APP_NAME = 'Time Tracker Admin';

/** Sets the browser tab title to "<title> · Time Tracker Admin". */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);
}
