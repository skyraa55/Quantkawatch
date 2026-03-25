.PHONY: setup up down logs test test-unit test-integration demo kong-setup demo-kong frontend-dev

setup:
	pnpm install

up:
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f --tail=200

test:
	pnpm --filter @quantzen/core test && pnpm --filter @quantzen/middleware test

test-unit:
	pnpm --filter @quantzen/core test && pnpm --filter @quantzen/middleware test:unit

test-integration:
	pnpm --filter @quantzen/middleware test:integration

demo:
	bash scripts/demo/run.sh

kong-setup:
	bash scripts/kong/setup.sh

demo-kong:
	bash scripts/demo/run-kong.sh

frontend-dev:
	pnpm --filter @quantzen/frontend dev
