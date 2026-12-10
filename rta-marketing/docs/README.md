# DealerFlow documentation

## Current product

- [Production architecture](architecture/current-production.md)
- [Architecture overview](architecture/overview.md)
- [API reference](architecture/api-reference.md)
- [AI assistant](architecture/ai-assistant.md)
- [Apify acquisition](architecture/apify-scraping.md)
- [Deployment](deployment/platform.md)
- [Environment configuration](deployment/environment.md)
- [Docker](deployment/docker.md)
- [Portfolio and quality evidence](PORTFOLIO.md)
- [Supported production scope](decisions/production-scope.md)

## Application layout

| Path within workspace | Status and responsibility |
| --- | --- |
| `apps/dealership-web` | Active CRM and public inventory frontend |
| `apps/dealership-api` | Active API, authorization and database workflows |
| `apps/scraping-actor` | Active on-demand inventory acquisition |
| `packages/db`, `packages/shared`, `packages/scrapers`, `packages/assistant-ui` | Shared workspace packages |
| `apps/scraping-api`, `apps/scraping-worker`, `apps/scraping-web` | Retained queue-based reference applications |
| `deploy/azure`, `infrastructure/aws` | Earlier deployment and worker implementations |

The reference applications still participate in workspace checks. They are not the active production acquisition path; see [legacy reference architecture](architecture/legacy-reference.md) and its safety gates. The `rta-marketing/` workspace root and existing package identifiers are retained for deployment compatibility.

## Engineering history

See [history](history/README.md) for earlier plans and audits. Historical findings do not replace current architecture documentation.
