import { SearchBox } from "../../features/search/SearchBox";
import { UserMenu } from "./UserMenu";

/** One row above every signed-in page: search at the left, the user menu at the right. */
export function TopBar() {
  return (
    <div
      role="group"
      aria-label="Top bar"
      className="mb-6 flex h-10 items-center justify-between gap-6"
    >
      <SearchBox />
      <UserMenu />
    </div>
  );
}
