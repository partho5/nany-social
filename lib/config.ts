export const config = {
  appName: 'Nany Social',
  /** Suggested name for the app the user creates on a platform. */
  platformAppName: '{appName} auto publishing app',
  /** Where platforms send users back to; the address for each is this base plus the platform id. */
  callbackBase: 'https://social.nanybot.com/integrations/social',
  privacyUrl: 'https://nanybot.com/privacy',
  termsUrl: 'https://nanybot.com/terms'
}

export const callbackUrl = (platformId: string) => `${config.callbackBase}/${platformId}`
export const homeUrl = () => new URL(config.privacyUrl).origin
/** The main domain (Google's "authorized domains" take it without subdomains), e.g. nanybot.com. */
export function siteDomain() {
  const labels = new URL(config.privacyUrl).hostname.split('.')
  // Two-part endings such as co.uk keep three labels.
  const long = labels.length > 2 && labels.at(-1)!.length === 2 && ['co', 'com', 'org', 'net', 'gov', 'ac'].includes(labels.at(-2)!)
  return labels.slice(long ? -3 : -2).join('.')
}

/** The suggested name, dropping trailing words that exceed the platform's limit. */
export function suggestedAppName(maxLength: number) {
  const words = config.platformAppName.replace('{appName}', config.appName).split(' ')
  while (words.length > 1 && words.join(' ').length > maxLength) words.pop()
  return words.join(' ').slice(0, maxLength)
}
