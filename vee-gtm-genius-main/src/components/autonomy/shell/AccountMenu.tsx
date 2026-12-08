import { Link } from 'react-router-dom';
import { useUser, useClerk, SignInButton } from '@clerk/clerk-react';
import { LogOut, HelpCircle } from 'lucide-react';
import { User, Building2 } from '@/components/icons/ds';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

/**
 * Account menu (PRD §6.2) — reachable from every authenticated Autonomy page
 * with at most one interaction. Wired to Clerk.
 */
export function AccountMenu() {
  const { user, isSignedIn } = useUser();
  const { signOut } = useClerk();

  if (!isSignedIn) {
    return (
      <SignInButton mode="modal">
        <button
          type="button"
          aria-label="Sign in"
          className="w-10 h-10 rounded-full bg-mt-50 hover:bg-mt-100 text-mt-accent flex items-center justify-center transition-colors"
        >
          <User className="h-4 w-4" />
        </button>
      </SignInButton>
    );
  }

  const displayName = user?.fullName || user?.username || user?.primaryEmailAddress?.emailAddress || 'Account';
  const email = user?.primaryEmailAddress?.emailAddress ?? '';
  const initials = (user?.firstName?.[0] ?? '') + (user?.lastName?.[0] ?? '') || displayName[0] || 'U';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Open account menu"
          className="w-10 h-10 rounded-full ring-1 ring-mt-border hover:ring-mt-accent/40 transition-shadow overflow-hidden"
        >
          <Avatar className="h-10 w-10">
            <AvatarImage src={user?.imageUrl} alt="" />
            <AvatarFallback className="bg-mt-50 text-mt-accent text-sm font-semibold">
              {initials.toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="end" className="w-64">
        <DropdownMenuLabel className="pb-2">
          <p className="text-sm font-semibold text-mt-ink truncate">{displayName}</p>
          {email && <p className="text-xs text-mt-ink-muted truncate mt-0.5">{email}</p>}
          <p className="text-[11px] text-mt-ink-subtle mt-1.5">Camden Council</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/help" className="cursor-pointer">
            <HelpCircle className="h-4 w-4 mr-2" />
            Help and support
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => signOut()}
          className="cursor-pointer text-mt-critical focus:text-mt-critical"
        >
          <LogOut className="h-4 w-4 mr-2" />
          Sign out
        </DropdownMenuItem>
        <div className="px-2 py-1.5 text-[10px] text-mt-ink-subtle flex items-center gap-1">
          <Building2 className="h-3 w-3" /> Made Tech Autonomy
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
