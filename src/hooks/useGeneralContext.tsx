import { createContext, useContext } from "react";

export const GeneralContext = createContext<Record<string, unknown> | null>(null);

export const useGeneralContext = (): Record<string, unknown> => {
  const context = useContext(GeneralContext);
  if (!context) {
    throw new Error(
      "useGeneralContext must be used within a GeneralDataProvider"
    );
  }
  return context;
};