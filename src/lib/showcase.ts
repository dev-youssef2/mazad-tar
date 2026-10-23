/** Demo fixtures are opt-in and can never be enabled in a production build. */
export function isShowcaseDataEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.NEXT_PUBLIC_SHOWCASE_DATA === "true"
  );
}
