"""
Creates a custom rule for ingesting proto information from pyprotoc_plugin.
"""

load("@aspect_bazel_lib//lib:write_source_files.bzl", "write_source_files")
load("@aspect_rules_js//js:defs.bzl", "js_library")
load("@aspect_rules_ts//ts:defs.bzl", "ts_project")
load("@com_github_grpc_grpc//bazel:python_rules.bzl", "py_grpc_library", "py_proto_library")
load("@com_github_reboot_dev_pyprotoc_plugin//:rules.bzl", "create_protoc_plugin_rule")
load("@rbt_pypi//:requirements.bzl", "requirement")
load("@rules_python//python:defs.bzl", "py_library")
load("//reboot:versions.bzl", "REBOOT_VERSION")

_py_reboot_files = create_protoc_plugin_rule(
    "@com_github_reboot_dev_reboot//reboot:protoc-gen-reboot_python",
    extensions = ("_rbt.py",),
)

def py_proto_with_grpc_library_typed(
        name,
        proto_library,
        visibility = None):
    """Helper for generating better proto libraries.

    Args:
        name: target name.
        proto_library: a `proto_library` containing the `.proto` file.
        visibility: bazel visibility.
    """

    py_proto_library(
        name = name + "_pb2_py",
        deps = [proto_library],
    )

    py_grpc_library(
        name = name + "_pb2_grpc_py",
        srcs = [proto_library],
        deps = [
            ":" + name + "_pb2_py",
        ],
    )

    py_library(
        name = name,
        visibility = visibility,
        srcs = [],
        deps = [
            ":" + name + "_pb2_py",
            ":" + name + "_pb2_grpc_py",
        ],
    )

def py_reboot_library(
        name,
        proto,
        proto_library = "",
        py_deps = [],
        visibility = None):
    """
    Helper macro for invoking 'protoc' using the 'protoc-gen-reboot_python' plugin.

    Args:
        name: name of the library.
        proto: the `.proto` file producing the library.
        proto_library: label of a `proto_library` containing the `proto` file.
        py_deps: python dependencies of the produced library.
        visibility: Bazel visibility.
    """

    _py_reboot_files(
        name = name + "_files",
        srcs = [proto],
        deps = [proto_library],
    )

    py_proto_with_grpc_library_typed(
        name = name + "_library",
        proto_library = proto_library,
        visibility = visibility,
    )

    py_library(
        name = name,
        srcs = [":" + name + "_files"],
        visibility = visibility,
        # We should add user defined deps after the 'grpcio' requirement, to
        # make sure 'grpcio' path will be before any other dependency on a
        # PYTHONPATH, while generating a bootstrap python for the 'py_binary'.
        # We had an issue about using two versions of the 'cygrpc.so' which
        # are coming from 'grpcio' and the 'com_github_grpc_grpc' repo.
        # See https://github.com/reboot-dev/mono/issues/2347
        # Keep these `deps` in sync with the `reboot.*`, `rbt.*`, and
        # `log.*` modules that the generated code (`reboot.py.j2`)
        # imports. The `reboot` and `rbt.v1alpha1` package roots are
        # PEP 420 namespace packages (no `__init__.py`), so they have
        # no library target and resolve implicitly. Targets from the
        # `reboot` workspace are reached by their external label, never
        # a local one, so that a `pip_package` in another workspace that
        # maps `com_github_reboot_dev_reboot` to a requirement (see
        # `workspace_requirements`) leaves them out of its wheel.
        deps = [
            requirement("grpcio"),
            requirement("grpcio-status"),
            requirement("googleapis-common-protos"),
            requirement("protobuf"),
            requirement("tzlocal"),
            "@com_github_reboot_dev_reboot//reboot/aio/backoff:python",
            "@com_github_reboot_dev_reboot//log:log_py",
            "@com_github_reboot_dev_reboot//reboot:versioning_py",
            "@com_github_reboot_dev_reboot//reboot:wait_for_tasks_py",
            "@com_github_reboot_dev_reboot//reboot/state_machines:events_py",
            "@com_github_reboot_dev_reboot//reboot/state_machines:interpreter_py",
            "@com_github_reboot_dev_reboot//reboot/mcp:context_py",
            "@com_github_reboot_dev_reboot//reboot/mcp:helpers_py",
            "@com_github_reboot_dev_reboot//reboot/mcp:ui_py",
            "@com_github_reboot_dev_reboot//reboot/aio:call_py",
            "@com_github_reboot_dev_reboot//reboot/aio:caller_id_py",
            "@com_github_reboot_dev_reboot//reboot/aio:contexts_py",
            "@com_github_reboot_dev_reboot//reboot/aio:headers_py",
            "@com_github_reboot_dev_reboot//reboot/aio:idempotency_py",
            "@com_github_reboot_dev_reboot//reboot/aio:placement_py",
            "@com_github_reboot_dev_reboot//reboot/aio:servicers_py",
            "@com_github_reboot_dev_reboot//reboot/aio:state_managers_py",
            "@com_github_reboot_dev_reboot//reboot/aio:stubs_py",
            "@com_github_reboot_dev_reboot//reboot/aio:tasks_py",
            "@com_github_reboot_dev_reboot//reboot/aio:types_py",
            "@com_github_reboot_dev_reboot//reboot/aio:external_py",
            "@com_github_reboot_dev_reboot//reboot/aio:tracing_py",
            "@com_github_reboot_dev_reboot//reboot/aio:workflows_py",
            "@com_github_reboot_dev_reboot//reboot/nodejs:python_py",
            "@com_github_reboot_dev_reboot//reboot:api_py",
            "@com_github_reboot_dev_reboot//reboot:settings_py",
            "@com_github_reboot_dev_reboot//reboot:time_py",
            "@com_github_reboot_dev_reboot//reboot/aio:aborted_py",
            "@com_github_reboot_dev_reboot//reboot/aio/auth:__init___py",
            "@com_github_reboot_dev_reboot//reboot/aio/auth:authorizers_py",
            "@com_github_reboot_dev_reboot//reboot/aio/auth:token_verifiers_py",
            "@com_github_reboot_dev_reboot//reboot/aio/internals:channel_manager_py",
            "@com_github_reboot_dev_reboot//reboot/aio/internals:middleware_py",
            "@com_github_reboot_dev_reboot//reboot/aio/internals:tasks_cache_py",
            "@com_github_reboot_dev_reboot//reboot/aio/internals:tasks_dispatcher_py",
            "@com_github_reboot_dev_reboot//rbt/v1alpha1:nodejs_py_proto",
            ":" + name + "_library",
        ] + py_deps,
    )

_ts_reboot_react_files = create_protoc_plugin_rule(
    "@com_github_reboot_dev_reboot//reboot:protoc-gen-reboot_react",
    extensions = ("_rbt_react.ts",),
    env = {
        "REBOOT_REACT_EXTENSIONS": "true",
    },
)

def js_reboot_react_library(
        name,
        proto,
        srcs = [],
        proto_deps = [],
        deps = [],
        declaration = True,
        visibility = None):
    """
    Macro that wraps the necessary '_ts_reboot_react_files', and 'ts_project' targets.
    """
    _ts_reboot_react_files(
        name = name + "_ts_reboot_react_files",
        srcs = [proto],
        deps = proto_deps,
    )

    ts_project(
        name = name,
        srcs = srcs + [
            ":" + name + "_ts_reboot_react_files",
        ],
        declaration = declaration,
        tsconfig = {
            "compilerOptions": {
                "declaration": True,
                "module": "es2015",
                "moduleResolution": "node",
                # Skip type-checking third-party `.d.ts`
                # files; they may have peer-dependency or
                # cross-package type mismatches that are
                # outside our control.
                "skipLibCheck": True,
                "target": "es2018",
            },
        },
        deps = deps + [
            "//:node_modules/react",
            "//:node_modules/react-dom",
            "//:node_modules/uuid",
            "//:node_modules/@bufbuild/protobuf",
            "//:node_modules/@reboot-dev/reboot-react",
            "//:node_modules/@reboot-dev/reboot-web",
            "//:node_modules/@reboot-dev/reboot-api",
        ],
        visibility = visibility,
    )

_ts_reboot_files = create_protoc_plugin_rule(
    "@com_github_reboot_dev_reboot//reboot:protoc-gen-reboot_nodejs",
    extensions = ("_rbt.ts",),
    env = {
        "REBOOT_NODEJS_EXTENSIONS": "true",
    },
)

def js_reboot_library(
        name,
        proto,
        srcs = [],
        deps = [],
        declaration = True,
        visibility = None):
    """
    Macro that wraps the necessary '_ts_reboot_files', and 'ts_project' targets.
    """
    _ts_reboot_files(
        name = name + "_ts_reboot_files",
        srcs = [proto],
        deps = srcs,
    )

    ts_project(
        name = name,
        srcs = srcs + [
            ":" + name + "_ts_reboot_files",
        ],
        declaration = declaration,
        tsconfig = {
            "compilerOptions": {
                "declaration": True,
                "module": "nodenext",
                "moduleResolution": "nodenext",
                "target": "es2020",
            },
        },
        deps = deps + [
            "//:node_modules/@bufbuild/protobuf",
            "//:node_modules/@reboot-dev/reboot",
            "//:node_modules/@reboot-dev/reboot-api",
            "//:node_modules/@standard-schema/spec",
            "//:node_modules/@types/node",
            "//:node_modules/uuid",
        ],
        visibility = visibility,
    )

def _isolate_filegroup_to_directory_impl(ctx):
    outdir = ctx.actions.declare_directory("{}.dir".format(ctx.attr.name))
    args = ctx.actions.args()
    args.add(outdir.path)
    for src in ctx.files.srcs:
        # For files from external repos, `short_path` starts
        # with `../<repo_name>/`. Strip that prefix so all
        # files are placed relative to the output directory.
        short_path = src.short_path
        if short_path.startswith("../"):
            # Remove the `../<repo_name>/` prefix.
            short_path = "/".join(short_path.split("/")[2:])
        args.add(src.path + " " + short_path)
    ctx.actions.run_shell(
        outputs = [outdir],
        inputs = ctx.files.srcs,
        arguments = [args],
        command = """
outdir="$1";
shift;
for file_tuple in "$@"; do
  read -r file short_path  <<< "$file_tuple"
  dest_path="${outdir}/${short_path}"
  mkdir -p "$(dirname "${dest_path}")"
  cp "${file}" "${dest_path}"
done
                """,
    )
    return [
        DefaultInfo(files = depset([outdir])),
    ]

_isolate_filegroup_to_directory = rule(
    _isolate_filegroup_to_directory_impl,
    attrs = {
        "srcs": attr.label_list(
            allow_files = True,
            mandatory = True,
        ),
    },
)

def _js_proto_files(
        name,
        proto,
        proto_deps = [],
        visibility = None):
    """
    Helper macro for invoking 'protoc' using the 'protoc-gen-es' plugin.
    """
    if proto.startswith("//") or not proto.endswith(".proto"):
        fail(
            "Expecting '.proto' file in the current directory " +
            "for 'proto = ' (without using absolute path '//' prefix)",
        )

    if proto.startswith(":"):
        proto = proto.lstrip(":")

    proto_pb_js = proto[:-6] + "_pb.js"
    proto_pb_d_ts = proto[:-6] + "_pb.d.ts"

    descriptor_set_in = ""

    if len(proto_deps) > 0:
        descriptor_set_in = "--descriptor_set_in=" + "$(locations {})".format(
            proto_deps[0],
        )

    for proto_dep in proto_deps[1:]:
        descriptor_set_in += ":" + "$(locations {})".format(proto_dep)

    native.genrule(
        name = name,
        srcs = [proto] + proto_deps + [
            "@com_github_reboot_dev_reboot//:node_modules/@bufbuild/protobuf",
            "@com_github_reboot_dev_reboot//:node_modules/@bufbuild/protobuf/dir",
            "@com_github_reboot_dev_reboot//:node_modules/@bufbuild/protoplugin",
            "@com_github_reboot_dev_reboot//:node_modules/@typescript/vfs",
            "@com_github_reboot_dev_reboot//:node_modules/typescript",
        ],
        outs = [
            proto_pb_js,
            proto_pb_d_ts,
        ],
        # NOTE NOTE NOTE: we are generating `.d.ts` and `.js` files
        # here even though when someone does `rbt generate` they'll just
        # get `.ts`. We could consider passing `--es_target=ts` below
        # and then wrapping all of this in a `ts_project(...)`
        # instead.
        #
        # NOTE NOTE NOTE: when this rule is invoked from a different repo than
        # where it is defined, the `$(location {proto})` will resolve to a path
        # prefixed by `external/name_of_the_repo_this_rule_is_used_in/` - for
        # example `external/foo/path/to/my.proto`. The descriptor set (and
        # therefore the `protoc` compiler) knows the file as simply
        # `path/to/my.proto`, so this prefix must be removed, if present.
        cmd_bash = """
            proto_path=$(location {proto})
            if [[ "$$proto_path" == external/* ]]; then
              # Remove any `external/[...]/` prefixes. See comment above for why
              # this is necessary.
              proto_path=$$(echo $$proto_path | sed 's|external/[^/]*/\\(.*\\)|\\1|')
            fi

            node_binary_path=$(execpath @node//:node)
            PATH="$$PATH:$$(dirname $$node_binary_path)"

            protoc_gen_es_dir="$(execpath @com_github_reboot_dev_reboot//:node_modules/@bufbuild/protoc-gen-es/dir)"
            PATH="$$PATH:$$protoc_gen_es_dir/bin"

            # We don't actually need the protobuf package's directory, but we
            # want to find the path to the `node_modules` directory above it.
            # `protobuf_pkg_dir` should look like:
            #
            # [...]/node_modules/.aspect_rules_js/@bufbuild+protobuf@1.10.1/node_modules/@bufbuild/protobuf
            #
            # So we strip off the last 5 elements of the path.
            #
            # TODO: Find a more robust way to find this path.
            protobuf_pkg_dir="$(execpath @com_github_reboot_dev_reboot//:node_modules/@bufbuild/protobuf/dir)"
            NODE_PATH="$$(dirname $$(dirname $$(dirname $$(dirname $$(dirname $$protobuf_pkg_dir)))))"
            export NODE_PATH

            # We need to handle two cases:
            # 1. The proto file is a source file; we can pass it
            #    directly to `protoc`.
            # 2. The proto file is a generated file; it lives in
            #    `bazel-out/...` and we need to adjust the
            #    `--proto_path` accordingly to output to the correct
            #    directory.
            if [[ "$$proto_path" == bazel-out/* ]]; then
              # For generated files, extract the `bazel-out`
              # configuration folder, e.g. `bazel-out/k8-fastbuild/bin`.
              # This makes `protoc` output to the package directory.
              config_dir=$$(echo $$proto_path | cut -d'/' -f1-3)
              relative_proto=$$(echo $$proto_path | cut -d'/' -f4-)
              $(execpath @com_google_protobuf//:protoc) \\
                --plugin=protoc-gen-es=$(execpath //reboot:protoc-gen-es_with_deps) \\
                --proto_path=$$config_dir \\
                --es_out=. \\
                {descriptor_set_in} \\
                $$relative_proto
            else
              $(execpath @com_google_protobuf//:protoc) \\
                --plugin=protoc-gen-es=$(execpath //reboot:protoc-gen-es_with_deps) \\
                --es_out=. \\
                {descriptor_set_in} \\
                $$proto_path
            fi
            # Not every `.proto` file contains `message`s, so not every `.proto`
            # file produces an output from the `es` protoc plugin. Bazel still
            # expects to see a file though, so the fallback is to create an
            # empty module.
            proto_pb_js_dir="$$(dirname $(locations {proto_pb_js}))"
            proto_pb_d_ts_dir="$$(dirname $(locations {proto_pb_d_ts}))"
            if ls {package_name}/*.js 1>/dev/null 2>&1; then
                cp {package_name}/*.js $$proto_pb_js_dir
                cp {package_name}/*.d.ts $$proto_pb_d_ts_dir
            else
                echo "export {{}};" > "$$proto_pb_js_dir/{proto_pb_js}"
                echo "export {{}};" > "$$proto_pb_d_ts_dir/{proto_pb_d_ts}"
            fi
        """.format(
            descriptor_set_in = descriptor_set_in,
            proto = proto,
            package_name = native.package_name(),
            proto_pb_js = proto_pb_js,
            proto_pb_d_ts = proto_pb_d_ts,
        ),
        tools = [
            "//reboot:protoc-gen-es_with_deps",
            "@com_google_protobuf//:protoc",
            "@com_github_reboot_dev_reboot//:node_modules/@bufbuild/protoc-gen-es/dir",
            "@node//:node",
        ],
        visibility = visibility,
    )

def js_proto_library(
        name,
        proto,
        package_json,
        proto_deps = [],
        js_deps = [],
        visibility = None):
    """
    Macro that wraps the necessary '_js_proto_files' and 'js_library' targets.

    Use this macro if you _only_ want the 'protoc-gen-es' generated
    code. If you need 'protoc-gen-reboot_react' output use
    'js_reboot_react_library'.

    Args:
        name: target name.
        proto: '.proto' file.
        proto_deps: proto dependencies.
        js_deps: JavaScript dependencies.
        package_json: package.json to include as a src "asset".
        visibility: bazel visiility.
    """
    _js_proto_files(
        name = name + "_js_proto_files",
        proto = proto,
        proto_deps = proto_deps,
    )

    srcs = [":" + name + "_js_proto_files"]

    if package_json != None:
        srcs.append(package_json)

    native.filegroup(
        name = name + ".files",
        srcs = srcs,
        visibility = visibility,
    )

    js_library(
        name = name,
        srcs = srcs,
        declarations = srcs,
        deps = js_deps + [
            "//:node_modules/@bufbuild/protobuf",
        ],
        visibility = visibility,
    )

def write_merged_source_files(name, write_path, srcs = None, output_groups = [""], diff_test = True):
    """
    Writes a series of input target srcs into a merged output directory.

    Args:
      name: Target name.
      write_path: The output directory to write all sources to.
      srcs: Source labels that should be written.
      output_groups: The output groups of the `srcs` that should be included.
      diff_test: True to fail the build if the files do not exist.
    """

    # Collect all of the relevant output groups from the sources.
    output_group_srcs = []
    for output_group in output_groups:
        group_name = name + "_inputs_" + output_group
        native.filegroup(
            name = group_name,
            srcs = srcs,
            output_group = output_group,
        )
        output_group_srcs.append(":" + group_name)

    # Then copy them into a single directory.
    _isolate_filegroup_to_directory(
        name = name + "_inputs",
        srcs = output_group_srcs,
    )

    # And write out that directory.
    write_source_files(
        name = name,
        files = {
            write_path: ":" + name + "_inputs",
        },
        diff_test = diff_test,
    )

_py_boilerplate_reboot_files = create_protoc_plugin_rule(
    "@com_github_reboot_dev_reboot//reboot:protoc-gen-reboot_python_boilerplate",
    extensions = ("_servicer.py",),
)

def py_boilerplate_reboot_library(
        name,
        proto,
        proto_library,
        visibility = None):
    """
    Helper macro for invoking 'protoc' using the 'protoc-gen-reboot_python' plugin.
    """
    _py_boilerplate_reboot_files(
        name = name + "_py_boilerplate_reboot_files",
        srcs = [proto],
        deps = [proto_library],
    )

    py_reboot_library(
        name = name + "_py_reboot",
        proto = proto,
        proto_library = proto_library,
        visibility = visibility,
    )

    py_library(
        name = name,
        srcs = [":" + name + "_py_boilerplate_reboot_files"],
        visibility = visibility,
        deps = [
            ":" + name + "_py_reboot",
        ],
    )

_ts_boilerplate_reboot_files = create_protoc_plugin_rule(
    "@com_github_reboot_dev_reboot//reboot:protoc-gen-reboot_nodejs_boilerplate",
    extensions = ("_servicer.ts",),
)

def ts_reboot_boilerplate_files(
        name,
        proto,
        deps,
        visibility = None):
    """
    Helper macro for invoking 'protoc' using the 'protoc-gen-reboot_nodejs_boilerplate' plugin.
    """
    _ts_boilerplate_reboot_files(
        name = name + "_ts_boilerplate_reboot_files",
        srcs = [proto],
        deps = deps,
    )

    native.filegroup(
        name = name,
        srcs = [":" + name + "_ts_boilerplate_reboot_files"],
        visibility = visibility,
    )

_ts_reboot_web_files = create_protoc_plugin_rule(
    "@com_github_reboot_dev_reboot//reboot:protoc-gen-reboot_web",
    extensions = ("_rbt_web.ts",),
    env = {
        "REBOOT_WEB_EXTENSIONS": "true",
    },
)

def js_reboot_web_library(
        name,
        proto,
        srcs = [],
        proto_deps = [],
        deps = [],
        declaration = True,
        visibility = None):
    """
    Macro that wraps the necessary '_ts_reboot_files', and 'ts_project' targets.
    """
    _ts_reboot_web_files(
        name = name + "_ts_reboot_web_files",
        srcs = [proto],
        deps = proto_deps,
    )

    ts_project(
        name = name,
        srcs = srcs + [
            ":" + name + "_ts_reboot_web_files",
        ],
        declaration = declaration,
        tsconfig = {
            "compilerOptions": {
                "declaration": True,
                "module": "es2015",
                "moduleResolution": "node",
                "target": "es2018",
            },
        },
        deps = deps + [
            "//:node_modules/uuid",
            "//:node_modules/@bufbuild/protobuf",
            "//:node_modules/@reboot-dev/reboot-react",
            "//:node_modules/@reboot-dev/reboot-web",
            "//:node_modules/@reboot-dev/reboot-api",
        ],
        visibility = visibility,
    )

def generate_version_py(name):
    # Creates a custom rule for generating a version.py file,
    # which contains the version of the Reboot library.
    native.genrule(
        name = name,
        outs = ["version.py"],
        cmd = "echo 'REBOOT_VERSION = \"{version}\"' > $@".format(version = REBOOT_VERSION),
        visibility = ["//visibility:public"],
    )

def generate_version_ts(name):
    # Creates a custom rule for generating a version.js file,
    # which contains the version of the Reboot library.
    native.genrule(
        name = name,
        outs = ["version.ts"],
        cmd = "echo 'export const REBOOT_VERSION = \"{version}\"' > $@".format(version = REBOOT_VERSION),
        visibility = ["//visibility:public"],
    )
