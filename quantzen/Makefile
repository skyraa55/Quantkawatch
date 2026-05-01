.PHONY: setup up down logs up-prod down-prod logs-prod test test-unit test-integration demo kong-setup demo-kong frontend-dev control-panel-up bootstrap-dev full-stack-up

setup:
	pnpm install

up:
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f --tail=200

up-prod:
	docker compose -f docker-compose.prod.yml --env-file .env.production up --build -d

down-prod:
	docker compose -f docker-compose.prod.yml --env-file .env.production down

logs-prod:
	docker compose -f docker-compose.prod.yml --env-file .env.production logs -f --tail=200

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
	npm run dev --prefix apps/frontend_new/frontend

control-panel-up:
	bash scripts/run-control-panel.sh

bootstrap-dev:
	bash scripts/bootstrap-dev.sh

full-stack-up:
	bash scripts/run-full-stack.sh
