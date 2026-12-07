// Runtime asset URLs for the cafe lab (public/assets/cafe-lab/). Root-absolute so they resolve on /cafe-lab and /cafe-lab/ alike.
export const assetUrl = (name) => {
  const base = import.meta.env.BASE_URL || '/';
  const root = base.startsWith('.') ? '/' : base;
  return `${root}assets/cafe-lab/${name}`;
};
