#!/usr/bin/env bash
# Deploys and removes pull requests' previews on the server, at https://pr-<number>.$PREVIEW_DOMAIN,
# which nginx sends to port 10000 + <number> (nginx.conf). The workflow (.github/workflows/preview.yaml)
# runs it over SSH, with a key that `authorized_keys` allows to run this script only, its words in SSH_ORIGINAL_COMMAND:
#   deploy <number> <commit> <user>  pulls the commit's images, with the registry's token on stdin, and starts them
#   remove <number>                  stops a preview and deletes its database
#   prune <number>...                removes every preview but those of the numbers given, the open pull requests
#   list                             prints the numbers of the previews
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
compose_file="$here/compose.yaml"
state=${PREVIEW_STATE:-$HOME/previews}
domain=${PREVIEW_DOMAIN:-preview.nguyen.me.uk}
# Each takes about 250 MiB besides what its pages compute; production needs the rest.
max_previews=${PREVIEW_MAX:-10}

if [[ $# -eq 0 && -n ${SSH_ORIGINAL_COMMAND:-} ]]; then
  read -ra args <<<"$SSH_ORIGINAL_COMMAND"
  set -- "${args[@]}"
fi

fail() {
  echo "preview.sh: $*" >&2
  exit 1
}

check_number() {
  [[ $1 =~ ^[1-9][0-9]{0,3}$ ]] || fail "not a pull request's number: $1"
}

compose() {
  local number=$1
  shift
  PORT=$((10000 + number)) docker compose -f "$compose_file" --project-directory "$state/$number" \
    -p "preview-$number" "$@"
}

list() {
  mkdir -p "$state"
  find "$state" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | grep -E '^[0-9]+$' | sort -n || true
}

# Previews' images that no container uses any longer, such as those of a pull request's earlier commits:
# Docker refuses to remove the others. Production's images are left to its deployment.
prune_images() {
  docker images --format '{{.Repository}}:{{.Tag}}' 'ghcr.io/ecam-brussels/learning-preview-*' |
    xargs -r docker image rm >/dev/null 2>&1 || true
}

write_env() {
  local number=$1 password secret
  password=$(openssl rand -hex 24)
  secret=$(openssl rand -base64 32)
  # The same as long as the preview lives, so that its database and sessions last across commits.
  cat >"$state/$number/.env" <<EOF
POSTGRES_USER=preview
POSTGRES_PASSWORD=$password
POSTGRES_DB=preview
DATABASE_URL=postgres://preview:$password@postgres:5432/preview
SYMAPI_URL=http://symapi:8000
BETTER_AUTH_URL=https://pr-$number.$domain
BETTER_AUTH_SECRET=$secret
MICROSOFT_CLIENT_ID=unused
MICROSOFT_CLIENT_SECRET=unused
ADMINS=admin@ecam.be
PREVIEW=1
EOF
  chmod 600 "$state/$number/.env"
}

deploy() {
  local number=$1 commit=$2 user=$3
  check_number "$number"
  [[ $commit =~ ^[0-9a-f]{40}$ ]] || fail "not a commit: $commit"
  [[ $user =~ ^[A-Za-z0-9][A-Za-z0-9-]{0,38}$ ]] || fail "not a GitHub user: $user"
  if [[ ! -d $state/$number ]] && (($(list | wc -l) >= max_previews)); then
    fail "already $max_previews previews: close a pull request, or remove its preview, first"
  fi

  mkdir -p "$state/$number"
  [[ -f $state/$number/.env ]] || write_env "$number"
  # Outside every preview's project, so that removing one keeps the videos the others show.
  docker volume create learning-preview-videos >/dev/null

  # A login of its own, which neither production's deployment nor another preview's undoes.
  # Global, for the trap, which runs once the function has returned.
  DOCKER_CONFIG=$(mktemp -d)
  export DOCKER_CONFIG
  videos=$(mktemp)
  trap 'rm -rf "$DOCKER_CONFIG" "$videos"' EXIT
  docker login ghcr.io -u "$user" --password-stdin >/dev/null

  export IMAGE_TAG=$commit
  compose "$number" --profile videos pull --quiet
  compose "$number" run --rm -T seed </dev/null
  compose "$number" run --rm --no-deps -T --entrypoint cat learning dist/server/videos.json >"$videos"
  compose "$number" run --rm -T videos <"$videos"
  compose "$number" up -d --no-build --wait --wait-timeout 180 --remove-orphans
  prune_images
  echo "https://pr-$number.$domain"
}

remove() {
  local number=$1
  check_number "$number"
  [[ -d $state/$number ]] || return 0
  IMAGE_TAG=none compose "$number" --profile videos down -v --remove-orphans
  rm -rf "${state:?}/$number"
  prune_images
}

case ${1:-} in
  deploy)
    [[ $# -eq 4 ]] || fail 'usage: deploy <number> <commit> <user>'
    deploy "$2" "$3" "$4"
    ;;
  remove)
    [[ $# -eq 2 ]] || fail 'usage: remove <number>'
    remove "$2"
    ;;
  prune)
    shift
    for open in "$@"; do check_number "$open"; done
    for number in $(list); do
      [[ " $* " == *" $number "* ]] || remove "$number"
    done
    ;;
  list)
    list
    ;;
  *)
    fail 'usage: deploy <number> <commit> <user> | remove <number> | prune <number>... | list'
    ;;
esac
