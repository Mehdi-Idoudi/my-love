export type PublicConfig = {
  appName: string;
};

export const publicConfig: PublicConfig = {
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Everafter",
};
