// Coordinates in metres. Local +Z points from the car towards the salon.
export const bankX=-10.05,bankZ=2.55;
export const liftX=[-1.68,1.68];
export const depth=2.81;
export function toBuilding(view){
  return {...view,x:bankX+view.z,z:bankZ-view.x,yaw:view.yaw-Math.PI/2};
}
export function toLanding(view){
  return {...view,x:bankZ-view.z,z:view.x-bankX,yaw:view.yaw+Math.PI/2};
}
export function placeBank(group){
  group.rotation.y=Math.PI/2;
  group.position.x=bankX;
  group.position.z=bankZ;
}
