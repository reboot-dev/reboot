import { NativeLibrary } from "@reboot-dev/reboot";
import { MousePosition } from "@reboot-dev/reboot-std-api/presence/mouse_tracker/v1/mouse_position_rbt.js";
import { Presence } from "@reboot-dev/reboot-std-api/presence/v1/presence_rbt.js";
import { Subscriber } from "@reboot-dev/reboot-std-api/presence/subscriber/v1/subscriber_rbt.js";
export * from "@reboot-dev/reboot-std-api/presence/v1/presence_rbt.js";

export const PRESENCE_LIBRARY_NAME = "reboot.std.presence.v1.presence";

// The presence servicers: `Presence`, `Subscriber` and `MousePosition`.
// `authorizer` applies to every method of all three; without one the
// library admits the application itself or a caller with a verified
// token.
export function presenceLibrary({
  presenceAuthorizer,
  subscriberAuthorizer,
  mousePositionAuthorizer,
}: {
  // Just using `Presence.Authorizer` results in ts(2749), "refers to a value,
  // but is being used as a type." `InstanceType<typeof ...>` allows us to
  // refer to the type.
  presenceAuthorizer?: InstanceType<typeof Presence.Authorizer>;
  subscriberAuthorizer?: InstanceType<typeof Subscriber.Authorizer>;
  mousePositionAuthorizer?: InstanceType<typeof MousePosition.Authorizer>;
} = {}): NativeLibrary {
  const authorizers: NativeLibrary["authorizers"] = {};
  if (presenceAuthorizer !== undefined) {
    authorizers["presence_authorizer"] = presenceAuthorizer;
  }
  if (subscriberAuthorizer !== undefined) {
    authorizers["subscriber_authorizer"] = subscriberAuthorizer;
  }
  if (mousePositionAuthorizer !== undefined) {
    authorizers["mouse_position_authorizer"] = mousePositionAuthorizer;
  }
  return {
    nativeLibraryModule: PRESENCE_LIBRARY_NAME,
    nativeLibraryFunction: "presence_library",
    authorizers,
  };
}
