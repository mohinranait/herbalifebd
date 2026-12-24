type Measurements = {
  weight?: number | string | null;
  dimensions?: {
    length?: number | string | null;
    width?: number | string | null;
    height?: number | string | null;
  } | null;
};

/**
 * Weight and package size from the product form as database columns. Only what was
 * sent is returned, so an update leaves the rest alone; an emptied field becomes null.
 */
export function measurementColumns(source: Measurements | null | undefined): Record<string, number | null> {
  const sent = {
    weight: source?.weight,
    dimensionLength: source?.dimensions?.length,
    dimensionWidth: source?.dimensions?.width,
    dimensionHeight: source?.dimensions?.height,
  };

  const columns: Record<string, number | null> = {};
  for (const [column, value] of Object.entries(sent)) {
    if (value === undefined) continue;
    const parsed = Number(value);
    columns[column] = parsed > 0 ? parsed : null;
  }
  return columns;
}
