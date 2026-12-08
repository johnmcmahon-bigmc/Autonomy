import { createContext, useContext } from 'react';

interface CloneContextValue {
  onCloneNode: (nodeId: string) => void;
}

export const CloneContext = createContext<CloneContextValue>({ onCloneNode: () => {} });
export const useCloneContext = () => useContext(CloneContext);
