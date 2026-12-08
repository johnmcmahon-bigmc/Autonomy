/**
 * Resident Experience component library
 * ------------------------------------------------------------------
 * A trauma-informed, GOV.UK-style set of components for the resident-facing
 * conversation surface (Made Tech "Concierge" design language).
 */
export { civicTheme, justiceTheme, RESIDENT_THEMES, type ResidentTheme, type ResidentTone } from './theme';
export { ResidentThemeProvider, useResidentTheme } from './ThemeContext';
export {
  useResidentAppearance, useResidentAppearanceValue, useResidentCssValue, loadAppearance,
  themeToCssVars, RESIDENT_CSS_REFERENCE, ResidentAvatarContext,
  DEFAULT_APPEARANCE, CAMDEN_PRESET, type AppearanceConfig,
} from './appearance';
export { ResidentSurface } from './ResidentSurface';
export { MessageBubble, ThreadRow, type Side, type Attachment } from './MessageBubble';
export { QuickReplies, WelcomeSuggestions, type QuickReply } from './QuickReplies';
export {
  CamdenMark,
  CamdenWordmark,
  CamdenHousingIdentity,
  VerifiedServiceBadge,
  OrganisationLogo,
} from './BrandMarks';
export {
  VerifiedBadge, Avatar, StatusPill, PrimaryButton, CtaRow,
  InfoRow, DayDivider, TypingIndicator, Composer,
} from './primitives';
export { ResidentActivityIndicator, type ResidentActivityIndicatorProps } from './ResidentActivityIndicator';
export {
  AgentCard, CardSection, CardHeader, ChecklistCard, OfficerCard, StepList,
  SuccessCard, ProgressTimeline, ServiceCard, DocumentCard, type TimelineStep,
} from './cards';
export {
  GovUkPayButton, PaymentCard, PaymentReceiptCard, PaymentHistoryList,
  type PaymentLine, type PaymentRecord,
} from './payments';
export {
  SecuredNote, IdentityCheckCard, AddressConfirmCard,
} from './identity';
export {
  ConversationalForm, type FormField, type FormFieldType,
} from './forms';
export {
  RentBalanceCard, TenancyDetailsCard, type TenancyRow,
} from './tenancy';
export { ConversationActionRenderer } from './ConversationActionRenderer';
