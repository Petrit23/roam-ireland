// In the browser the card is shown but only its words can be shared.
export const canSharePicture = false;

export async function sharePicture(_card: unknown, _title: string): Promise<boolean> {
  return false;
}
