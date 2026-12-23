Feature: Activity Audit Report

  @regression @reports @ARCPOC-383 @ARCPOC-1971
  Scenario: Activity Audit Report - Render report filters
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User Sees Title of Page Contains "Reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Activity audit"
    Then User See "Activity audit" On The Page
    Then User See "Provides a report of all user activity for a given period and optionally filtered by username." On The Page
    Then User Should See The Date Field "Date from"
    Then User Should See The Date Field "Date to"
    Then User Should See The Textbox "Username"
    Then User Should See The Textbox "Activity"

  @regression @reports @ARCPOC-383
  Scenario: Activity Audit Report - Download report Fails With Invalid From and To Headers
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Activity audit"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "Enter date from"
    Then User Sees Validation Error Banner "Enter date to"

  @regression @reports @ARCPOC-383
  Scenario: Activity Audit Report - Download report Fails With To date Before From Date
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Activity audit"
    When User Set Date Field "Date from" To "27/02/2026"
    When User Set Date Field "Date to" To "27/01/2026"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "Date to must be on or after Date from"

  @regression @reports @ARCPOC-383
  Scenario: Activity Audit Report - Download report Fails No Activity
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Activity audit"
    When User Set Date Field "Date from" To "27/02/2026"
    When User Set Date Field "Date to" To "27/03/2026"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "At least 1 activity is required"

  @regression @reports @core @ARCPOC-383 @ARCPOC-1748 @ARCPOC-1822 @ARCPOC-1850 @ARCPOC-1999
  Scenario: Activity Audit Report - Download; Re-download And Preview Recently Completed Report Successfully
    When User Signs In With Microsoft SSO As "user1"
    Then User Clears Downloaded CSVs
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Activity audit"
    When User Set Date Field "Date from" To "27/02/2026"
    Then User Should Not See The Link "Remove"
    Then User Selects "Add application" From The Textbox "Activity" Autocomplete By Typing "Add application"
    Then User Sees Text "Add application" In "Selected activities" Field
    When User Set Date Field "Date to" To "28/02/2026"
    When User Clicks On The "Download CSV" Button
    Then User Sees Success Banner "Report downloaded" Containing "The activity audit report has downloaded."
    Then User Verifies CSV "<CSVFileName>" Is Downloaded
    Given User Authenticates Via API As "user1"
    When User Makes GET API Request To "/reports/jobs"
    Then User Verify Response Status Code Should Be "200"
    Then User Stores Response Body Property "[0].id" As "jobId"
    Then User Verifies Latest Downloaded CSV Contains Text "Activity Audit Report" In Row 1
    Then User Verifies The Downloaded CSV Has Headers In Row 2:
      | Event Name   |
      | Table Name   |
      | Column Name  |
      | Old Value    |
      | New Value    |
      | Created Date |
      | User Name    |
    Then User Clicks On The Link Using Exact Text Match "Applications"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    # Re-download recently completed report
    Then User Should See The Table "Recently completed reports"
    And User Should See Table "Recently completed reports" Header "Report type"
    And User Should See Table "Recently completed reports" Header "Completed"
    Then User See "You can download your recently generated reports again." On The Page
    Then User Should See Row 1 In Table "Recently completed reports" With Values:
      | Report type    |
      | Activity audit |
    When User Starts Monitoring Report Generation Requests
    Then User Should See Row In Table "Recently completed reports" With Values:
      | Report type    | Completed                   |
      | Activity audit | todaydisplay at timenowhhmm |
    When User Clicks "Select" Then "Download" Button From Menu In Row Of Table "Recently completed reports" With:
      | Report type    |
      | Activity audit |
    Then User Verifies CSV "activity_audit_report-" Is Downloaded
    Then User See "The activity audit report has downloaded." On The Page
    And No Report Generation Request Is Made
    Then User Clears Downloaded CSVs
    # Preview and close without downloading recently completed report
    When User Starts Monitoring Recent Report Downloads
    Given User Starts Capturing Pop Up Windows
    When User Clicks "Select" Then "Preview" Link From Menu In Row Of Table "Recently completed reports" With:
      | Report type    |
      | Activity audit |
    Then User Should See Pop Up Window Named "appreg-report-preview"
    When User Opens The Captured Pop Up Window
    Then User Sees Page Heading "Report preview"
    And User Should See The Table "Report contents"
    When User Closes The Report Preview And Returns To Recent Reports
    Then User Should See The Table "Recently completed reports"
    And No Report Is Downloaded
    # Preview and download recently completed report
    Given User Starts Capturing Pop Up Windows
    When User Clicks "Select" Then "Preview" Link From Menu In Row Of Table "Recently completed reports" With:
      | Report type    |
      | Activity audit |
    Then User Should See Pop Up Window Named "appreg-report-preview"
    And User Should See Pop Up Window URL Contains "/reports/:jobId/preview"
    When User Opens The Captured Pop Up Window
    Then User Sees Page Heading "Report preview"
    And User See "Activity audit" On The Page
    And User See "Completed todaydisplay at timenowhhmm UK time" On The Page
    And User Should See Row 1 In Table "Report contents" With Values:
      | Event Name                    | Table Name        |
      | Create Entry Application List | application_lists |
    And No Report Is Downloaded
    When User Clicks On The "Download CSV" Button
    Then User Verifies CSV "activity_audit_report-" Is Downloaded
    And User Verifies Latest Downloaded CSV Contains Text "Activity Audit Report" In Row 1
    And User Verifies The Downloaded CSV Has Headers In Row 2:
      | Event Name   |
      | Table Name   |
      | Column Name  |
      | Old Value    |
      | New Value    |
      | Created Date |
      | User Name    |
    And User Clears Downloaded CSVs
    Examples:
      | CSVFileName                    |
      | activity-audit-report-todayiso |

  @regression @reports @ARCPOC-1401
  Scenario: Activity Audit Report - verify "Clear search" button functionality
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Activity audit"
    When User Set Date Field "Date from" To "27/02/2026"
    When User Set Date Field "Date to" To "27/03/2026"
    Then User Should Not See The Link "Remove"
    Then User Selects "Add application" From The Textbox "Activity" Autocomplete By Typing "Add application"
    Then User Enters "user1" Into The "Username" Textbox
    When User Clicks On The "Clear filters" Button
    Then User Verifies The Date field "Date from" Is Empty
    Then User Verifies The Date field "Date to" Is Empty
    Then User Verifies The "Username" Textbox Is Empty
    Then User Verifies The "Activity" Textbox Is Empty

  @regression @reports @ARCPOC-1850
  Scenario: User sees an empty state when no recent reports are available
    When User Signs In With Microsoft SSO As "admin3"
    Then User Clears Downloaded CSVs
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Recent reports" On The Page
    And User See "You have no recent reports available for download." On The Page
    And User Should Not See The Table "Recently completed reports"

  @regression @reports @ARCPOC-1831 @ARCPOC-1833
  Scenario Outline: Activity Audit Report - Verify modal dialog for Warnings When User Tries To Navigate Away While Report Is Being Generated
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Activity audit"
    When User Set Date Field "Date from" To "<StartDate>"
    When User Set Date Field "Date to" To "<EndDate>"
    Then User Should Not See The Link "Remove"
    Then User Selects "Add application" From The Textbox "Activity" Autocomplete By Typing "Add application"
    Then User Sees Text "Add application" In "Selected activities" Field
    When User Clicks On The "Download CSV" Button
    # ARCPOC-1833: All the radio button are disabled while the report is being generated
    Then User Verifies The Radio Button "Combined application list" Is Disabled
    Then User Verifies The Radio Button "Activity audit" Is Disabled
    Then User Verifies The Radio Button "Fees" Is Disabled
    Then User Verifies The Radio Button "List maintenance" Is Disabled
    Then User Verifies The Radio Button "Search warrants" Is Disabled
    Then User Verifies The Radio Button "Workload" Is Disabled
    Then User Verifies The Radio Button "Duration" Is Disabled
    Then User Verifies The Radio Button "Private prosecutors index" Is Disabled
    # User Tries to move away from the page while the report is being generated
    Then User Clicks On The Link Using Exact Text Match "Applications"
    Then User Should See The Modal Dialog With Heading "Leave the reports page?"
    Then User Should See The Text "Your report is still being generated and downloaded. If you leave this page, you will not receive it." In The Modal Dialog
    Then User Should See The Modal Dialog With Button "Stay on this page"
    Then User Should See The Modal Dialog With Button "Leave this page"
    When User Clicks On The "Stay on this page" Button
    Then User Clicks On The Link Using Exact Text Match "Applications"
    Then User Should See The Modal Dialog With Heading "Leave the reports page?"
    When User Clicks On The "Leave this page" Button
    Then User Should Not See The Modal Dialog
    Examples:
      | StartDate  | EndDate |
      | 01/01/2001 | today   |
