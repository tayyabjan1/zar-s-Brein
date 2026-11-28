FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY backend/ZarsErp.Api/ZarsErp.Api.csproj backend/ZarsErp.Api/
RUN dotnet restore backend/ZarsErp.Api/ZarsErp.Api.csproj
COPY backend/ZarsErp.Api/ backend/ZarsErp.Api/
RUN dotnet publish backend/ZarsErp.Api/ZarsErp.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .
RUN mkdir -p /app/data
ENV ASPNETCORE_URLS=http://0.0.0.0:10000
EXPOSE 10000
ENTRYPOINT ["dotnet", "ZarsErp.Api.dll"]
