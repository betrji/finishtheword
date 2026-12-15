// Heights are registration points in the illustrated figure's coordinate system.
// The four points beyond the crown follow the same path as the seven in the body.
export const heart = {name:'Heart', y:366, color:'#52df89', petals:12} as const;
export const chakras = [
  {name:'Earth Star',     y:640, color:'#ffb851', petals:8},
  {name:'Root',           y:535, color:'#ef493c', petals:4},
  {name:'Sacral',         y:483, color:'#ff8b26', petals:6},
  {name:'Solar Plexus',   y:424, color:'#ffcf27', petals:10},
  heart,
  {name:'Throat',         y:307, color:'#45d6ed', petals:8},
  {name:'Third Eye',      y:222, color:'#737bff', petals:6},
  {name:'Crown',          y:178, color:'#d58bff', petals:12},
  {name:'Soul Star',      y:144, color:'#ff9dbf', petals:8},
  {name:'Universal',      y:110, color:'#8ff3f4', petals:10},
  {name:'Galactic',       y:76,  color:'#c7b3ff', petals:12},
  {name:'Divine Gateway', y:42,  color:'#ffdc6e', petals:12},
] as const;

