import { createContext, useContext } from "react";

const ExportAdminContext = createContext(false);

/** Lo monta AppLayout con el `isAdmin` que ya tiene, para no repetir useAuth en cada botón. */
export function ExportAdminProvider({ isAdmin, children }: { isAdmin: boolean; children: React.ReactNode }) {
  return <ExportAdminContext.Provider value={isAdmin}>{children}</ExportAdminContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useExportAdmin(): boolean {
  return useContext(ExportAdminContext);
}
