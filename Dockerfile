# Stage 1: Build React Desktop + Mobile PWA + APK static bundle
FROM node:22-alpine AS frontend
WORKDIR /src
COPY mobile/zars-erp-mobile ./mobile/zars-erp-mobile
COPY frontend/zars-erp-web/package*.json ./frontend/zars-erp-web/
WORKDIR /src/frontend/zars-erp-web
RUN npm ci
COPY frontend/zars-erp-web ./
ENV VITE_SAME_ORIGIN_API=true
RUN npm run build

# Stage 2: Publish .NET 10 Web API
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend
WORKDIR /src
COPY backend/ZarsErp.Api/ZarsErp.Api.csproj backend/ZarsErp.Api/
RUN dotnet restore backend/ZarsErp.Api/ZarsErp.Api.csproj
COPY backend/ZarsErp.Api/ backend/ZarsErp.Api/
RUN dotnet publish backend/ZarsErp.Api/ZarsErp.Api.csproj -c Release -o /app/publish --no-restore

# Stage 3: Production Runtime (.NET 10 API + Static Web + Mobile + APK)
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=backend /app/publish .
COPY --from=frontend /src/frontend/zars-erp-web/dist ./wwwroot
RUN mkdir -p /app/data
ENV ASPNETCORE_URLS=http://0.0.0.0:5270
ENV URLS=http://0.0.0.0:5270
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 5270
ENTRYPOINT ["dotnet", "ZarsErp.Api.dll", "--urls", "http://0.0.0.0:5270"]
