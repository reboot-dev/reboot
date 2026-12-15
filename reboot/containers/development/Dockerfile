# This file provides a container suitable for development of a Reboot
# application.
#
# Note that this Dockerfile produces a regular Docker container that can be used
# for development; it does NOT (by itself) produce a "Dev Container". To produce
# a Dev Container, the `.devcontainer/devcontainer.json` file uses this
# Dockerfile as a starting point and then adds additional features.

# Raw `curl` downloads in this file retry transient failures with
# `--retry 5 --retry-all-errors -f` (plain `--retry` does not retry
# connection resets; `-f`/`--fail` turns an HTTP error status into a
# failed download rather than writing the error body to the output
# file). Installer scripts are downloaded to a temporary file and
# executed from it rather than piped straight into an interpreter,
# because on a retry after a mid-body failure curl re-sends the whole
# body into the already-written pipe, corrupting the stream.

# The same pinned Ubuntu base as the repo-root `Dockerfile` uses.
FROM ubuntu:jammy-20251001

################### Container for development work #####################
# The following sections are required to get a working container that can be
# used for any kind of development, not just Reboot development.

### Basic tools.
#
# Installs:
# * `wget` and `curl` to install other tools, with `ca-certificates` to make
#   https calls.
# * `gnupg` to allow us to verify the integrity of downloaded files.
# * `sudo` to allow administrative actions by our future non-root user.
RUN apt-get update && apt-get install -y --no-install-recommends \
  ca-certificates \
  wget \
  curl \
  gnupg \
  sudo \
  # Clean up, leaving a smaller layer.
  && rm -rf /var/lib/apt/lists/*

### Docker-in-Docker
# Docker-in-Docker  (AKA "dind") is required for any development using
# containers that use bind-mounts, since the alternative, Docker-on-Docker
# (where /var/run/docker.sock is mounted), will root bind-mounts on the host,
# instead of in the container where the actual development is happening.
#
# We install Docker-in-Docker using the same script that Dev Containers use. See
# the Dev Container feature's documentation for more information:
#   https://github.com/devcontainers/features/tree/main/src/docker-in-docker
#
# Our addition is that we set an entrypoint that starts Docker before the user
# is handed control; see the final notes below.
#
# From version 4.0.0 on, the `docker-init.sh` that this script installs
# picks the `iptables-nft` backend when the host's kernel has no
# `ip_tables` module (e.g. an Ubuntu 26.04 host); with the legacy
# backend `dockerd` can't start on such a host. Releases after 4.1.3
# source helper files that sit next to `install.sh`, so installing one
# of those takes more than this single download.
ARG DIND_VERSION=4.1.3
RUN curl --retry 5 --retry-all-errors -f https://raw.githubusercontent.com/devcontainers/features/feature_docker-in-docker_${DIND_VERSION}/src/docker-in-docker/install.sh -o /tmp/install_dind.sh \
  && chmod +x /tmp/install_dind.sh \
  # Skip the script's `buildx` GitHub download, since the `moby-buildx`
  # apt package installed by this same script already provides `docker
  # buildx`.
  && INSTALLDOCKERBUILDX=false /tmp/install_dind.sh \
  && rm /tmp/install_dind.sh

# The inner Docker daemon stores its images and containers under
# /var/lib/docker. That directory must NOT live on this container's
# own overlayfs: mounting an overlay whose layers themselves live on
# an overlayfs is rejected by the kernel with `invalid argument`,
# which breaks every `docker run` inside this container. (Docker's
# containerd image store, the default since Docker 29, fails hard on
# this; the older `overlay2` driver silently fell back to the slow
# `vfs` driver.) Declaring the directory a VOLUME makes Docker place
# it on an anonymous volume on the host's real filesystem, exactly
# like the official `docker:dind` image does. When this image is
# used as a Dev Container, the docker-in-docker feature mounts its
# own named volume here instead.
VOLUME /var/lib/docker

# The same holds for /var/lib/containerd: `docker-init.sh` runs its own
# `containerd`, which keeps the image layers that the inner
# containers' overlays are mounted from in that directory.
VOLUME /var/lib/containerd

### Non-root user.
#
# This follows suggestions from:
#   https://code.visualstudio.com/remote/advancedcontainers/add-nonroot-user
ARG USERNAME=dev
# ATTENTION: the following UID and GID are NOT the final values. They will have
#            to be adjusted at container startup-time, to match the UID and GID
#            of the user running the container. If we don't then the user inside
#            the container will read/write mounted volumes (like the working
#            directory) with different permissions/ownership than the user
#            outside the container, which leads to all sorts of nasty problems.
#            In a Dev Container, this is handled by the Dev Container CLI
#            (and/or VSCode). In a standalone container, this is handled by the
#            `container-startup.sh` script loaded above.
#
# This not-quite-final UID/GID situation has a lot of impact on how we set up
# the rest of this container: changing a UID/GID involves (as a fixed part of
# `usermod --uid`) a `chown -R /home/$USERNAME`. That process would be VERY
# time-consuming (prohibitively so at container-start-time) if file-rich tools
# like `npm` and `pip` (and especially the packages installed by them) were
# present in the user's home directory. We therefore install those tools
# globally.
ARG UID=1000
ARG GID=1000

# Ensure presence of relevant system groups.
RUN groupadd -f --system docker
RUN groupadd -f --system ssh
RUN groupadd -f --system wheel

# Use Codespace tooling to improve the "livability" of this image. Amongst other
# things this creates a non-root user and sets up good integration between
# VSCode and `git`.
#
# For reference of options, see:
#   https://github.com/microsoft/vscode-dev-containers/blob/v0.209.6/containers/ubuntu/.devcontainer/base.Dockerfile
# For reference on script run, see:
#   https://github.com/microsoft/vscode-dev-containers/tree/main/script-library
# For further info, see:
#   https://github.com/microsoft/vscode-dev-containers/blob/main/script-library/docs/docker.md
#
# Default to bash shell and set env var for the docker-init we are about to
# start.
ENV SHELL=/bin/bash
ENV DOCKER_BUILDKIT=1
ARG VSCODE_SCRIPTS_COMMIT=ef146121026c67d41bbca80d9af482f20f89f9e0
# Some users prefer `zsh` over `bash`. We're happy to support that.
ARG INSTALL_ZSH=true
# We're happy with the versions of the packages that we have.
ARG UPGRADE_PACKAGES=false
# Do NOT install `oh-my-zsh` - it puts a lot of files in the user's home
# directory, which will cause a LONG delay when `chown`ing that directory if the
# user's UID/GID need to change at startup-time (see comments above).
ARG INSTALL_OH_MYS=false
RUN apt-get update && export DEBIAN_FRONTEND=noninteractive  \
  && curl --retry 5 --retry-all-errors -fsSL "https://raw.githubusercontent.com/microsoft/vscode-dev-containers/${VSCODE_SCRIPTS_COMMIT}/script-library/common-debian.sh" -o /tmp/common-debian.sh \
  && bash /tmp/common-debian.sh \
  "${INSTALL_ZSH}" "${USERNAME}" "${UID}" "${GID}" "${UPGRADE_PACKAGES}" "${INSTALL_OH_MYS}" \
  && rm /tmp/common-debian.sh \
  # Clean up, leaving a smaller layer.
  && rm -rf /var/lib/apt/lists/*

# Finish setting up user account:
# * Enable password-less `sudo` for users in group `wheel`; and...
# * Add users to relevant groups for `ssh`, `docker` and `sudo`.
RUN echo '%wheel ALL=(ALL) NOPASSWD:ALL' >> /etc/sudoers
RUN usermod -a -G ssh,docker,wheel ${USERNAME}
WORKDIR /home/$USERNAME

# Create a writable working directory for the developer. This point is moot when
# using a Dev Container (it does that for you), but is important when using a
# standalone (non-Dev-Container) image.
RUN mkdir -p /workspaces \
  && chown -R $USERNAME /workspaces

# Install GitHub CLI through Codespace's preferred mechanism.
# https://github.com/microsoft/vscode-dev-containers/blob/main/script-library/docs/github-cli.md
RUN apt-get update && export DEBIAN_FRONTEND=noninteractive  \
  && curl --retry 5 --retry-all-errors -fsSL "https://raw.githubusercontent.com/microsoft/vscode-dev-containers/main/script-library/github-debian.sh" -o /tmp/github-debian.sh \
  && bash /tmp/github-debian.sh \
  && rm /tmp/github-debian.sh \
  # Clean up, leaving a smaller layer.
  && rm -rf /var/lib/apt/lists/*


################### Reboot-specific tooling #####################
# The following sections make the container suitable for Reboot development.

### Python + ecosystem.
# Reboot is built on Python, so we need to install Python and some of its
# surrounding tools.
#
# Jammy's default Python version is 3.10, which is also Reboot's minimum
# Python version.
ARG PYTHON_VERSION=3.10

# Installs:
# * `python3` itself.
# * `python3-venv` to let Python tools create virtual environments.
# * `python3-pip` to allow installing of python packages.
# * `python3-dev` to allow PyPI source packages to build their wheel (essential
#                 for e.g. `psutil` on MacOS).
# * `build-essential` to allow PyPI source packages to build their wheel.
# * `python-is-python3` to make sure we're using python3 (not python2).
RUN apt-get update && apt-get install -y --no-install-recommends \
  python3 \
  python3-venv \
  python3-pip \
  python3-dev \
  build-essential \
  python-is-python3 \
  # Confirm that python3 is installed and that it has the expected version.
  && python3 --version | grep -Eq "^Python ${PYTHON_VERSION}.*" \
  # And that "python" (aka python3) is installed and has the expected version.
  && python --version | grep -Eq "^Python ${PYTHON_VERSION}.*" \
  # Clean up, leaving a smaller layer.
  && rm -rf /var/lib/apt/lists/*

# Install tooling useful to Python developers.
RUN pip install mypy==1.18.1

# Add the user's local bin directory to the PATH. Nothing is installed there
# _yet_, but given that the user won't have permissions to write to the system's
# bin directories, `pip` will place future user-installed scripts there.
RUN echo "export PATH=/home/$USERNAME/.local/bin:\$PATH" >> /home/$USERNAME/.bashrc

### Node.js + ecosystem.
# We obtain Node via the Node Version Manager (to allow us to easily switch Node
# versions), following these instructions:
#   https://github.com/nvm-sh/nvm#installing-and-updating
ARG NVM_VERSION=0.39.5
ARG NODE_MAJOR_VERSION=26
ARG NVM_DIR=/usr/local/nvm

RUN mkdir $NVM_DIR && \
  curl --retry 5 --retry-all-errors -f https://raw.githubusercontent.com/nvm-sh/nvm/v${NVM_VERSION}/install.sh -o /tmp/nvm-install.sh && \
  NVM_DIR="$NVM_DIR" bash /tmp/nvm-install.sh && \
  rm /tmp/nvm-install.sh && \
  . "$NVM_DIR/nvm.sh" && \
  nvm install ${NODE_MAJOR_VERSION}

# Have the non-root user load `nvm` on login.
RUN echo ". $NVM_DIR/nvm.sh" >> /home/$USERNAME/.bashrc

### Browser scenarios.
# A project's web app scenarios (the `reboot.bdd` web steps) drive the
# app in the Chromium that `playwright install chromium` downloads,
# which needs shared libraries it does not install. Playwright itself
# knows the list for this distribution, so have it install them.
RUN . "$NVM_DIR/nvm.sh" && npx --yes playwright install-deps chromium \
  && rm -rf /var/lib/apt/lists/* /root/.npm

# Install uv as the target user.
USER $USERNAME
RUN curl --retry 5 --retry-all-errors -LsSf https://astral.sh/uv/0.11.13/install.sh \
  -o /tmp/uv-install.sh \
  && sh /tmp/uv-install.sh \
  && rm /tmp/uv-install.sh

# Bazel's `--incompatible_strict_action_env` causes a hardcoded PATH to be used which
# does not include the path where `uv` is installed. Rather than changing Bazel's PATH,
# we ensure that `uv` is accessible on it.
# TODO: See https://github.com/reboot-dev/mono/issues/2652.
# Use `-f`: base images / Dev Container features may already provide a
# `uv` there, and ours (pinned) must win.
RUN sudo ln -sf "$HOME/.local/bin/uv" /usr/local/bin/uv
RUN echo "export PATH=\"$HOME/.local/bin:\$PATH\"" >> "$HOME/.bashrc"
# Then return to root.
USER root

################### Container startup sequence, ONLY for non-Dev-Container #######################

# This section is ONLY relevant for non-Dev-Container images. Dev Containers
# override the entrypoint we set below and instead manage the same functionality
# in their own way.
#
# When the container starts (as root), it needs to do a few things:
# 1. Switch the UID/GID of the non-root user we created above to match the
#    UID/GID of the host system's user.
# 2. Start Docker.
# 3. Hand control to the non-root user, running whatever command they requested.
COPY container-startup.sh /usr/local/share/
ENTRYPOINT ["/usr/local/share/container-startup.sh"]

# If the user doesn't request any other command, give them a shell.
CMD ["/bin/bash"]

