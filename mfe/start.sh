cd "$(dirname "$0")"
python3 -m http.server 5001 -d dist/admin &
python3 -m http.server 5002 -d dist/guest &
trap "kill 0" EXIT
python3 -m http.server 5000 -d shell
