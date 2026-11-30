import { createContext, useContext } from "react";
import { Link, useLocation } from "react-router-dom";

export const ShelfOwner = createContext(false);
export function useOwnerDoor() {
  const owner = useContext(ShelfOwner);
  const { search } = useLocation();
  return {
    to: owner ? "/room" : "/admin",
    state: { shelfSearch: search },
    label: owner ? "Reading Room" : "Owner sign in",
    owner,
  };
}

export function ReaderOwnerLink() {
  const door = useOwnerDoor();
  return <Link to={door.to} state={door.state}>{door.label}</Link>;
}
