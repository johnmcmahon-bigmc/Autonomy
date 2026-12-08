import { Link } from 'react-router-dom';
import { SignInButton } from '@clerk/clerk-react';
import { USE_CASE_NAV } from '@/data/publicServicesSite/navigation';

export function MadeTechFooter() {
  return (
    <footer className="bg-slate-50 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-1">
          <div className="flex items-center gap-2.5">
            <img src="/lovable-uploads/madetech-symbol.png" alt="" className="h-7 w-7 object-contain" />
            <span className="text-[15px] font-semibold text-slate-900">Made Tech Autonomy</span>
          </div>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            The only Autonomous Public Services Operating System.&nbsp;
          </p>
        </div>
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">Use cases</h4>
          <ul className="space-y-2">
            {USE_CASE_NAV.map((u) => (
              <li key={u.slug}>
                <Link to={u.href} className="text-sm text-slate-700 hover:text-[#0F766E]">
                  {u.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">Product</h4>
          <ul className="space-y-2">
            <li><a href="/#platform" className="text-sm text-slate-700 hover:text-[#0F766E]">Platform</a></li>
            <li><a href="/#why-made-tech" className="text-sm text-slate-700 hover:text-[#0F766E]">Why Made Tech</a></li>
            <li>
              <SignInButton mode="modal">
                <button className="text-sm text-slate-700 hover:text-[#0F766E]">Sign in</button>
              </SignInButton>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">Legal</h4>
          <ul className="space-y-2">
            <li><Link to="/terms-and-conditions" className="text-sm text-slate-700 hover:text-[#0F766E]">Terms and conditions</Link></li>
            <li><Link to="/privacy-policy" className="text-sm text-slate-700 hover:text-[#0F766E]">Privacy policy</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-200 py-5 px-4 sm:px-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Made Tech. Made Tech Autonomy is built for UK public services.
      </div>
    </footer>
  );
}
