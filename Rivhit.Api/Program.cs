using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Rivhit.Api.Data;
using Rivhit.Api.Models.Db;
using Rivhit.Api.Services.Attendance;
using Rivhit.Api.Services.Auth;
using Rivhit.Api.Services.Time;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

// Logging: Serilog replaces the default providers; ILogger<T> usage stays the same.
// Minimum levels come from the "Serilog" section in appsettings.json.
builder.Host.UseSerilog((context, services, loggerConfiguration) =>
{
    loggerConfiguration
        .ReadFrom.Configuration(context.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext()
        .WriteTo.Console();

    if (context.HostingEnvironment.IsDevelopment())
    {
        loggerConfiguration.WriteTo.File(
            path: Path.Combine(context.HostingEnvironment.ContentRootPath, "logs", "rivhit-.log"),
            rollingInterval: RollingInterval.Day,
            retainedFileCountLimit: 14,
            fileSizeLimitBytes: 10 * 1024 * 1024,
            rollOnFileSizeLimit: true,
            outputTemplate: "{Timestamp:yyyy-MM-dd HH:mm:ss.fff zzz} [{Level:u3}] {SourceContext}: {Message:lj} {Properties:j}{NewLine}{Exception}");
    }
});

// Add services to the container.
builder.Services.AddDbContext<AppDbContext>(options =>
{
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection"));
});

builder.Services.AddAuthentication(IdentityConstants.ApplicationScheme)
                .AddIdentityCookies();

builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-CSRF-TOKEN";
    options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
});

builder.Services.AddIdentityCore<AppUser>(options =>
                    {
                        options.User.RequireUniqueEmail = true;

                        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
                        options.Lockout.MaxFailedAccessAttempts = 7;
                        options.Lockout.AllowedForNewUsers = true;
                    })
                 .AddEntityFrameworkStores<AppDbContext>()
                 .AddSignInManager();

builder.Services.AddAuthorization();

builder.Services.ConfigureApplicationCookie(options => { 
    options.Cookie.HttpOnly = true;
    options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
    options.Cookie.SameSite = SameSiteMode.Strict;

    options.ExpireTimeSpan = TimeSpan.FromHours(8);

    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };

    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    };

});



builder.Services.AddControllersWithViews();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddHttpClient<IExternalTimeService, ExternalTimeService>(
    client =>
    {
        var baseUrl = builder.Configuration["ExternalTimeApi:BaseUrl"] ??
                      throw new InvalidOperationException("ExternalTimeApi:BaseUrl is missing.");

        client.BaseAddress = new Uri(baseUrl);
        client.Timeout = TimeSpan.FromSeconds(10);
    });

builder.Services.AddScoped<IAttendanceService, AttendanceService>();
builder.Services.AddScoped<IAuthService,  AuthService>();
    
var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    await DevDataSeeder.SeedAsync(app.Services);

    app.UseSwagger();
    app.UseSwaggerUI();
}

// One log line per request: method, path (no query string), status code, elapsed time.
// Headers, cookies and bodies are never logged. 5xx responses and unhandled exceptions are logged as Error.
app.UseSerilogRequestLogging(options =>
{
    options.EnrichDiagnosticContext = (diagnosticContext, httpContext) =>
    {
        diagnosticContext.Set("UserId", httpContext.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value);
        diagnosticContext.Set("TenantId", httpContext.GetRouteValue("tenantId"));
    };
});

app.UseHttpsRedirection();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
