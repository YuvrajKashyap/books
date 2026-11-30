import type { ReactNode } from "react";
import { useOwner } from "../../shared/owner";
import { ShelfOwner } from "./ownerDoor";

export default function OwnerSession({ children }: { children: ReactNode }) {
  const owner = useOwner();
  return (
    <ShelfOwner.Provider value={Boolean(owner.library)}>
      {children}
    </ShelfOwner.Provider>
  );
}
