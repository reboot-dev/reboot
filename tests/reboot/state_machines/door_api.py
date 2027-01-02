from google.protobuf import text_format
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.api import (
    API,
    Exclusive,
    Field,
    Methods,
    Model,
    Reader,
    Transaction,
    Type,
    Writer,
)


class DoorState(Model):
    times_opened: int = Field(tag=1, default=0)
    locked: bool = Field(tag=2, default=False)


class GetResponse(Model):
    times_opened: int = Field(tag=1, default=0)


class CreateRequest(Model):
    starts_open: bool = Field(tag=1, default=False)


class OpenRequest(Model):
    by: str = Field(tag=1)
    # The bell that the door rings when it is opened, if any.
    bell_id: str = Field(tag=2, default="")


class KnockRequest(Model):
    times: int = Field(tag=1)


class KnockResponse(Model):
    times: int = Field(tag=1)


# An error: the door is already open.
class AlreadyOpen(Model):
    hint: str = Field(tag=1, default="")


# An error: the door was knocked on too many times.
class TooLoud(Model):
    times: int = Field(tag=1)


class Closed(Model):
    by: str = Field(tag=1, default="")


class Alarmed(Model):
    pass


class BellState(Model):
    rings: int = Field(tag=1, default=0)


class RingsResponse(Model):
    rings: int = Field(tag=1, default=0)


class LightState(Model):
    times_switched_off: int = Field(tag=1, default=0)


class TimesSwitchedOffResponse(Model):
    times: int = Field(tag=1, default=0)


class Rang(Model):
    rings: int = Field(tag=1, default=0)


class VisitorState(Model):
    rings_heard: int = Field(tag=1, default=0)


class RingsHeardResponse(Model):
    rings: int = Field(tag=1, default=0)


# The state machine of a visitor, who is `WAITING` once they arrive
# and `LET_IN` once the bell that has their id has rung twice, which
# `note_rings` notes.
VISITOR_STATE_MACHINE = text_format.Parse(
    """
    events: "tests.reboot.state_machines.door_api.Rang"
    initial: "WAITING"
    states {
      idle {
        name: "WAITING"
        description: "The visitor is waiting."
        transitions {
          until {
            description: "The bell rings twice."
            method: "bell_rang_twice"
            generates: "tests.reboot.state_machines.door_api.Rang"
            outcomes {
              events: "tests.reboot.state_machines.door_api.Rang"
              to: "LET_IN"
              actions {
                call {
                  description: "Note the rings."
                  inline { method: "note_rings" }
                }
              }
            }
          }
        }
      }
    }
    states {
      idle {
        name: "LET_IN"
        description: "The visitor is let in."
        final: true
      }
    }
    """,
    state_machine_pb2.StateMachine(),
)

# The state machine of a light, which is `ON` once it is switched on
# and `OFF` a tenth of a second later, which `count_off` counts.
LIGHT_STATE_MACHINE = text_format.Parse(
    """
    initial: "ON"
    states {
      idle {
        name: "ON"
        description: "The light is on."
        transitions {
          after {
            name: "SWITCH_OFF"
            description: "Nobody is there."
            duration { nanos: 100000000 }
            to: "OFF"
            actions {
              call { description: "Count it." inline { method: "count_off" } }
            }
          }
        }
      }
    }
    states {
      idle { name: "OFF" description: "The light is off." final: true }
    }
    """,
    state_machine_pb2.StateMachine(),
)

# The state machine of a door, which `create`, a factory, starts: at
# `OPEN` for a door that starts open, and at `CLOSED` otherwise. It is
# `CLOSED` until a call of `open`,
# and then `OPEN` until a `Closed`. A door that is locked while it is
# `OPEN` is `ALARMED`, which is final. While it is `OPEN` it rejects
# an `open` with `AlreadyOpen`, and while it is `CLOSED` its guard
# fails a `knock` of more than 3 times with `TooLoud`.
#
# An event or an error that is a model is named as the model is
# imported.
STATE_MACHINE = text_format.Parse(
    """
    events: "tests.reboot.state_machines.door_api.Closed"
    events: "tests.reboot.state_machines.door_api.Alarmed"
    factories {
      methods {
        name: "create"
        guard {
          description: "The door starts open."
          inline { method: "starts_open" }
        }
        accept { to: "OPEN" }
      }
      methods {
        name: "create"
        accept { to: "CLOSED" }
      }
    }
    states {
      idle {
        name: "CLOSED"
        description: "The door is closed."
        transitions {
          on {
            method {
              name: "open"
              guard {
                description: "The caller is allowed to open the door."
                inline { method: "is_allowed" }
              }
              accept {
                to: "OPEN"
                actions {
                  call {
                    description: "Count it."
                    inline {
                      method: "count"
                      generates: "tests.reboot.state_machines.door_api.Alarmed"
                    }
                  }
                }
              }
            }
          }
        }
        transitions {
          on {
            method {
              name: "knock"
              guard {
                description: "The knock is quiet."
                inline {
                  method: "is_quiet"
                  errors: "tests.reboot.state_machines.door_api.TooLoud"
                }
              }
              accept {
                response {
                  description: "It says how many times it heard."
                  inline { method: "heard" }
                }
              }
            }
          }
        }
      }
    }
    states {
      interruptible {
        name: "OPEN"
        description: "The door is open."
        initial: "QUIET"
        exit {
          actions {
            generate { event: "tests.reboot.state_machines.door_api.Alarmed" }
          }
        }
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.door_api.Closed"
              accept { to: "CLOSED" }
            }
          }
        }
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.door_api.Alarmed"
              accept {
                actions {
                  call {
                    description: "Sound the alarm."
                    inline { method: "sound" }
                  }
                }
              }
            }
          }
        }
        transitions {
          on {
            method {
              name: "open"
              reject {
                error: "tests.reboot.state_machines.door_api.AlreadyOpen"
                value {
                  fields {
                    key: "hint"
                    value { string_value: "Walk in" }
                  }
                }
              }
            }
          }
        }
        transitions {
          when {
            description: "The door is locked."
            condition { inline { method: "is_locked" } }
            to: "ALARMED"
          }
        }
        states { idle { name: "QUIET" description: "The alarm is quiet." } }
      }
    }
    states {
      idle {
        name: "ALARMED"
        description: "The alarm has gone off."
        final: true
        entry {
          actions {
            call {
              description: "Report the alarm."
              inline { method: "report" }
            }
          }
        }
      }
    }
    """,
    state_machine_pb2.StateMachine(),
)

api = API(
    Door=Type(
        state=DoorState,
        state_machine=STATE_MACHINE,
        methods=Methods(
            create=Transaction(
                request=CreateRequest,
                response=None,
                mode=Exclusive(),
                factory=True,
                mcp=None,
            ),
            get=Reader(
                request=None,
                response=GetResponse,
                mcp=None,
            ),
            open=Transaction(
                request=OpenRequest,
                response=None,
                mode=Exclusive(),
                errors=[AlreadyOpen],
                mcp=None,
            ),
            knock=Transaction(
                request=KnockRequest,
                response=KnockResponse,
                mode=Exclusive(),
                errors=[TooLoud],
                mcp=None,
            ),
        ),
    ),
    # A bell, which a door rings when it is opened.
    Bell=Type(
        state=BellState,
        methods=Methods(
            ring=Writer(
                request=None,
                response=None,
                mcp=None,
            ),
            rings=Reader(
                request=None,
                response=RingsResponse,
                mcp=None,
            ),
        ),
    ),
    # A light, whose state machine has an `after` transition.
    Light=Type(
        state=LightState,
        state_machine=LIGHT_STATE_MACHINE,
        methods=Methods(
            switch_on=Writer(
                request=None,
                response=None,
                mcp=None,
            ),
            times_switched_off=Reader(
                request=None,
                response=TimesSwitchedOffResponse,
                mcp=None,
            ),
        ),
    ),
    # A visitor, whose state machine has an `until` transition.
    Visitor=Type(
        state=VisitorState,
        state_machine=VISITOR_STATE_MACHINE,
        methods=Methods(
            arrive=Writer(
                request=None,
                response=None,
                mcp=None,
            ),
            rings_heard=Reader(
                request=None,
                response=RingsHeardResponse,
                mcp=None,
            ),
        ),
    ),
)
