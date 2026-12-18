export type CustomerProfileFields = { firstName: string; lastName: string; email: string; phone: string }

export function ProfileFields({ profile }: { profile?: CustomerProfileFields }) {
  return <>
    <label>First name<input name="firstName" autoComplete="given-name" defaultValue={profile?.firstName} maxLength={80} required /></label>
    <label>Last name<input name="lastName" autoComplete="family-name" defaultValue={profile?.lastName} maxLength={80} required /></label>
    <label>Email<input name="email" type="email" autoComplete="email" defaultValue={profile?.email} maxLength={254} required /></label>
    <label>Phone<input name="phone" type="tel" autoComplete="tel" defaultValue={profile?.phone} minLength={7} maxLength={30} required /></label>
  </>
}
