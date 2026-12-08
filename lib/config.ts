export const config = {
  appName: 'Nany Social',
  /** Suggested name for the app the user creates on a platform. */
  platformAppName: '{appName} auto publishing app'
}

/** The suggested name, dropping trailing words that exceed the platform's limit. */
export function suggestedAppName(maxLength: number) {
  const words = config.platformAppName.replace('{appName}', config.appName).split(' ')
  while (words.length > 1 && words.join(' ').length > maxLength) words.pop()
  return words.join(' ').slice(0, maxLength)
}
