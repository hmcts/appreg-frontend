Feature: List Maintenance Report

  @regression @reports @ARCPOC-381 @ARCPOC-246 @ARCPOC-1971
  Scenario: List Maintenance Report - Render report filters
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User Sees Title of Page Contains "Reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "List maintenance"
    Then User See "List maintenance" On The Page
    Then User See "Provides a report of all 'open' lists that are older than a specified date." On The Page
    Then User Should See The Date Field "Date from"
    Then User Should See The Date Field "Date to"
    Then User Should See The Textbox "Court"
    When User Toggles The Accordion "Advanced filters"
    Then User Should See The Textbox "List description"
    Then User Should See The Textbox "Criminal justice area"
    Then User Should See The Textbox "Other location description"

  @regression @reports @ARCPOC-381 @ARCPOC-246
  Scenario: List Maintenance Report - Validate date fields
    Given User Has No Downloaded CSVs
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    When User Selects The Radio Button "List maintenance"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "There is a problem Enter date from Enter date to"
    When User Set Date Field "Date from" To "27/02/2026"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "There is a problem Enter date to"
    When User Clicks On The "Clear filters" Button
    When User Set Date Field "Date to" To "27/03/2026"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "There is a problem Enter date from"
    When User Set Date Field "Date from" To "31/02/2026"
    When User Set Date Field "Date to" To "02/14/2026"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "Date from must be a valid date Date to must be a valid date"
    When User Set Date Field "Date from" To "27/03/2026"
    When User Set Date Field "Date to" To "27/02/2026"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "There is a problem Date to must be on or after Date from"

  @regression @reports @ARCPOC-381 @ARCPOC-246
  Scenario: List Maintenance Report - Preserve dates and enforce location exclusivity
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    When User Selects The Radio Button "Search warrants"
    When User Set Date Field "Date from" To "27/02/2026"
    When User Set Date Field "Date to" To "27/03/2026"
    When User Selects The Radio Button "List maintenance"
    Then User Verifies The Date field "Date from" Has Value "27/02/2026"
    Then User Verifies The Date field "Date to" Has Value "27/03/2026"
    When User Toggles The Accordion "Advanced filters"
    Then User Enters "Annex" Into The "Other location description" Textbox
    Then User Should See The Textbox "Court" Is Disabled
    Then User Should See The Textbox "Criminal justice area" Is Enabled

  @regression @reports @ARCPOC-381 @ARCPOC-246 @SC2 @ARCPOC-1999
  Scenario: List Maintenance Report - Download And Preview Completed CSV
    Given User Has No Downloaded CSVs
    Given User Authenticates Via API As "user1"
    When User Makes POST API Request To "/application-lists" With Body:
      | date        | time  | status | description                            | courtLocationCode |
      | todayiso-1d | 10:20 | OPEN   | List maintenance preview {SCENARIO_ID} | LCCC065           |
    Then User Verify Response Status Code Should Be "201"
    Then User Stores Response Body Property "id" As "previewListId"
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    When User Selects The Radio Button "List maintenance"
    When User Toggles The Accordion "Advanced filters"
    When User Set Date Field "Date from" To "today-1d"
    When User Set Date Field "Date to" To "today"
    Then User Selects "Leeds Combined Court Centre Set 7" From The Textbox "Court" Autocomplete By Typing "LCCC065"
    Then User Should See The Textbox "Criminal justice area" Is Disabled
    Then User Should See The Textbox "Other location description" Is Disabled
    Then User Enters "List maintenance preview {SCENARIO_ID}" Into The "List description" Textbox
    When User Clicks On The "Download CSV" Button
    Then User Waits For The Report Download To Complete
    Then User Verifies CSV "<CSVFileName>" Is Downloaded
    Then User Sees Success Banner "Report downloaded" Containing "The list maintenance report has downloaded."
    When User Makes GET API Request To "/reports/jobs"
    Then User Verify Response Status Code Should Be "200"
    Then User Stores Response Body Property "[0].id" As "jobId"
    Then User Verifies Latest Downloaded CSV Contains Text "List Maintenance Report" In Row 1
    Then User Verifies The Downloaded CSV Has Headers In Row 2:
      | List Date                 |
      | List Court House Name     |
      | List Other Location       |
      | CJA Code                  |
      | List Description          |
      | List Status               |
      | No Of Application Entries |
    Then User Clears Downloaded CSVs
    # Preview and close without downloading recently completed report
    When User Starts Monitoring Recent Report Downloads
    Given User Starts Capturing Pop Up Windows
    When User Clicks "Select" Then "Preview" Link From Menu In Row Of Table "Recently completed reports" With:
      | Report type      |
      | List maintenance |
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
      | Report type      |
      | List maintenance |
    Then User Should See Pop Up Window Named "appreg-report-preview"
    And User Should See Pop Up Window URL Contains "/reports/:jobId/preview"
    When User Opens The Captured Pop Up Window
    Then User Sees Page Heading "Report preview"
    And User See "List maintenance" On The Page
    And User See "Completed todaydisplay at timenowhhmm UK time" On The Page
    And User Should See Row 1 In Table "Report contents" With Values:
      | List Description                       | List Status |
      | List maintenance preview {SCENARIO_ID} | OPEN        |
    And No Report Is Downloaded
    When User Clicks On The "Download CSV" Button
    Then User Verifies CSV "list_maintenance_report-" Is Downloaded
    And User Verifies Latest Downloaded CSV Contains Text "List Maintenance Report" In Row 1
    And User Verifies The Downloaded CSV Has Headers In Row 2:
      | List Date                 |
      | List Court House Name     |
      | List Other Location       |
      | CJA Code                  |
      | List Description          |
      | List Status               |
      | No Of Application Entries |
    And User Clears Downloaded CSVs
    When User Makes DELETE API Request To "/application-lists/:previewListId"
    Then User Verify Response Status Code Should Be "204"
    Examples:
      | CSVFileName                      |
      | list-maintenance-report-todayiso |

  @regression @reports @ARCPOC-1401
  Scenario: List maintenance Report - verify "Clear search" button functionality
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "List maintenance"
    When User Toggles The Accordion "Advanced filters"
    When User Set Date Field "Date from" To "27/02/2026"
    When User Set Date Field "Date to" To "27/03/2026"
    Then User Enters "Stale lists" Into The "List description" Textbox
    Then User Selects "Cardiff Crown Court Set 4" From The Textbox "Court" Autocomplete By Typing "Cardiff"
    When User Clicks On The "Clear filters" Button
    Then User Verifies The Date field "Date from" Is Empty
    Then User Verifies The Date field "Date to" Is Empty
    Then User Verifies The "Court" Textbox Is Empty
    Then User Verifies The "List description" Textbox Is Empty

  @regression @reports @ARCPOC-1401
  Scenario: List maintenance Report - verify "Clear search" button functionality (CJA + Other location)
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "List maintenance"
    When User Toggles The Accordion "Advanced filters"
    When User Set Date Field "Date from" To "27/02/2026"
    When User Set Date Field "Date to" To "27/03/2026"
    Then User Enters "Stale lists" Into The "List description" Textbox
    Then User Selects "London" From The Textbox "Criminal Justice Area" Autocomplete By Typing "01"
    Then User Enters "Other location 1" Into The "Other location description" Textbox
    When User Clicks On The "Clear filters" Button
    Then User Verifies The Date field "Date from" Is Empty
    Then User Verifies The Date field "Date to" Is Empty
    Then User Verifies The "Criminal Justice Area" Textbox Is Empty
    Then User Verifies The "Other location description" Textbox Is Empty
    Then User Verifies The "List description" Textbox Is Empty
