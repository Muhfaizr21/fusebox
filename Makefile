.PHONY: all web build test bench clean run

BINARY := fusebox

all: build

web:
	cd web && npm install --no-audit --no-fund && npm run build

build: web
	CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o $(BINARY) ./cmd/fusebox

test:
	cd web && npm run typecheck
	go test -race -v ./...

bench:
	go test -bench=. -benchmem ./internal/firewall ./internal/server

run: build
	./$(BINARY) start

clean:
	rm -f $(BINARY)
	rm -rf web/dist
