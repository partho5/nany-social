export const config = {
  appName: 'Nany Social',
  /** Suggested name for the app the user creates on a platform. */
  platformAppName: '{appName} auto publishing app',
  /** Where platforms send users back to; the address for each is this base plus the platform id. */
  callbackBase: 'https://social.nanybot.com/integrations/social',
  privacyUrl: 'https://nanybot.com/privacy'
}

export const callbackUrl = (platformId: string) => `${config.callbackBase}/${platformId}`
export const homeUrl = () => new URL(config.privacyUrl).origin
export const siteDomain = () => new URL(config.privacyUrl).hostname.replace(/^www\./, '')

/** The suggested name, dropping trailing words that exceed the platform's limit. */
export function suggestedAppName(maxLength: number) {
  const words = config.platformAppName.replace('{appName}', config.appName).split(' ')
  while (words.length > 1 && words.join(' ').length > maxLength) words.pop()
  return words.join(' ').slice(0, maxLength)
}
