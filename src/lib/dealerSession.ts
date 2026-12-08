const KEY = "veyra_dealer";

export const isDealerSignedIn = (): boolean => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

export const markDealerSignedIn = (): void => {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    /* storage blocked: header falls back to the public link */
  }
};

export const clearDealerSession = (): void => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
};
