import React, {createContext, useContext} from 'react';

// Touch sheets on mobile (the native BottomSheet, the Selector sheet) show their icons one size up from what the
// caller asked: upstream sizes them for a pointer-driven popover, a sheet's rows are touch targets. Astryx Icon's
// resolved size passes through useSheetIconSize (source transform of Icon.tsx); outside a sheet it is unchanged.
const InSheet = createContext(false);
const NEXT_SIZE = {xsm: 'sm', sm: 'md', md: 'lg'};

export function SheetIconScale({children}) {
  return <InSheet.Provider value>{children}</InSheet.Provider>;
}

export function useSheetIconSize(size) {
  return useContext(InSheet) ? NEXT_SIZE[size] ?? size : size;
}
