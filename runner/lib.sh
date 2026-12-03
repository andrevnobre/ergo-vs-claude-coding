# Shared helpers. The project the agent works on lives in a Docker volume (Linux, case-sensitive filesystem),
# like a Linux CI runner, instead of a macOS bind mount (case-insensitive by default).
IMAGE="${IMAGE:-ergo-vs-claude-runner}"

vol_create() { # <name>
  docker volume create "$1" >/dev/null
  docker run --rm -u root -v "$1:/work" "$IMAGE" chown node:node /work
}

vol_load() { # <volume> <host-dir> [dest-subdir]: copies a host directory into the volume
  local dest="/work/${3:-}"
  COPYFILE_DISABLE=1 tar --no-xattrs --no-mac-metadata -C "$2" -cf - . | docker run --rm -i -v "$1:/work" "$IMAGE" bash -c "mkdir -p '$dest' && tar -C '$dest' -xf -"
}

vol_export() { # <volume> <host-dir>: copies the volume's contents to an (empty) host directory
  docker run --rm -v "$1:/work" "$IMAGE" tar -C /work -cf - . | tar -C "$2" -xf -
}

vol_rm() { docker volume rm -f "$1" >/dev/null 2>&1 || true; }
