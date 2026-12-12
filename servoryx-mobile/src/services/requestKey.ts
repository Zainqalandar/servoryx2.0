export function requestKey() {
  // This UUID deduplicates retries. Authorization does not depend on its secrecy.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, position => {
    const byte = Math.floor(Math.random() * 16);
    return (position === 'x' ? byte : (byte % 4) + 8).toString(16);
  });
}
