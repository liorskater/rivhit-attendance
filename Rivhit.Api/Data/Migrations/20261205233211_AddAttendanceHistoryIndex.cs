using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rivhit.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddAttendanceHistoryIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_AttendanceRecords_History",
                table: "AttendanceRecords",
                columns: new[] { "TenantId", "EmployeeId", "ClockInAt", "Id" },
                descending: new[] { false, false, true, true })
                .Annotation("SqlServer:Include", new[] { "ClockOutAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_AttendanceRecords_History",
                table: "AttendanceRecords");
        }
    }
}
