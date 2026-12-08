// QA round 8 — switched hard-coded `#594CE8` fills to `currentColor` so
// consumers can control tint via parent `text-*`. Removed the
// auto-generated header so the codegen doesn't clobber this on re-run.
import * as React from "react";

export interface UsersIconProps extends Omit<React.SVGProps<SVGSVGElement>, "size"> {
  size?: number | string;
}

export const Users = React.forwardRef<SVGSVGElement, UsersIconProps>(
  ({ size, width = size ?? "20", height = size ?? "20", ...props }, ref) => (
    <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" ref={ref} width={width} height={height} {...props}>
<g clipPath="url(#clip0_11626_20738)">
<path fillRule="evenodd" clipRule="evenodd" d="M15.6041 10.2578C14.6541 10.2578 13.7625 10.4495 13.0125 10.7745C15.6375 11.5328 17.4958 13.3495 17.5458 15.4745C18.9125 15.2995 20.3875 14.7828 20.3875 13.3745C20.3875 11.6828 18.1958 10.2578 15.6041 10.2578Z" fill="currentColor"/>
<path fillRule="evenodd" clipRule="evenodd" d="M15.5792 9.05693H15.5958C17.3708 9.05693 18.8208 7.6069 18.8208 5.84023C18.8208 4.06523 17.3708 2.61523 15.5958 2.61523C15.2458 2.61523 14.9125 2.67357 14.5958 2.77357C15.1708 3.62357 15.5042 4.64857 15.5042 5.7569C15.5125 6.8819 15.1625 7.96523 14.5042 8.86527C14.8458 8.99027 15.2042 9.05693 15.5792 9.05693Z" fill="currentColor"/>
<path fillRule="evenodd" clipRule="evenodd" d="M7.39572 10.7661C6.64572 10.4495 5.75405 10.2578 4.81238 10.2578C2.22072 10.2578 0.0290527 11.6828 0.0290527 13.3745C0.0290527 14.7828 1.49572 15.2911 2.86238 15.4745C2.90405 13.3495 4.76238 11.5328 7.39572 10.7661Z" fill="currentColor"/>
<path fillRule="evenodd" clipRule="evenodd" d="M4.81237 9.05693H4.83737C5.21237 9.05693 5.5707 8.99027 5.91237 8.86527C5.27904 7.99857 4.90404 6.92357 4.90404 5.7569C4.90404 4.64857 5.23737 3.62357 5.81237 2.77357C5.4957 2.67357 5.16237 2.61523 4.81237 2.61523C3.03737 2.61523 1.5957 4.06523 1.5957 5.84023C1.5957 7.6069 3.03737 9.05693 4.81237 9.05693Z" fill="currentColor"/>
<path fillRule="evenodd" clipRule="evenodd" d="M10.2038 11.6211C6.90294 11.6211 4.11377 13.4178 4.11377 15.5444C4.11377 18.2944 8.69709 18.2944 10.2038 18.2944C12.8188 18.2944 16.2954 18.0111 16.2954 15.5619C16.2954 13.4253 13.5054 11.6211 10.2038 11.6211Z" fill="currentColor"/>
<path fillRule="evenodd" clipRule="evenodd" d="M10.2043 9.81171H10.2318C11.311 9.80838 12.3243 9.38421 13.0843 8.61838C13.8452 7.85258 14.2618 6.83674 14.2577 5.75924C14.2577 3.52341 12.4402 1.70508 10.2043 1.70508C7.96936 1.70508 6.15186 3.52341 6.15186 5.75924C6.15186 7.99341 7.96936 9.81171 10.2043 9.81171Z" fill="currentColor"/>
</g>
<defs>
<clipPath id="clip0_11626_20738">
<rect width="20" height="20" fill="white"/>
</clipPath>
</defs>
</svg>
  )
);
Users.displayName = "Users";
