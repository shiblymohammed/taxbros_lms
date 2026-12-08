import {
  apiErrorCode,
  currentLocation,
  selfAttendanceApi,
  type StudentCheckInResult,
} from './self-attendance';

/**
 * Student check-in with the location fallback: sends the location first when the institute uses
 * one, otherwise tries the network check and asks for the location only if the server needs it.
 * Used by the Check in button and by automatic check-in.
 */
export async function studentCheckInHere(
  registerId: string,
  usesLocation: boolean
): Promise<StudentCheckInResult> {
  let coords = usesLocation ? await currentLocation() : null;
  try {
    return await selfAttendanceApi.studentCheckIn(registerId, coords);
  } catch (err) {
    if (apiErrorCode(err) !== 'LOCATION_REQUIRED' || coords) throw err;
    coords = await currentLocation();
    if (!coords) throw err;
    return selfAttendanceApi.studentCheckIn(registerId, coords);
  }
}
