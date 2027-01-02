import { UserButton } from "@clerk/nextjs";

/** The account menu. Holds its space while Clerk loads, so nothing beside it moves. */
export function AccountButton() {
  return (
    <div className="flex size-11 items-center justify-center">
      <UserButton userProfileMode="navigation" userProfileUrl="/account" />
    </div>
  );
}
