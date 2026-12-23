Feature: Combined Application List Report

  @regression @reports @ARCPOC-2008 @ARCPOC-2026
  Scenario: Combined Application List Report - Download; Re-download And Preview Recently Completed Report Successfully
    Given User Has No Downloaded CSVs
    And User Authenticates Via API As "user1"
    When User Makes POST API Request To "/application-lists" With Object Builder:
      | date                     | todayiso                              |
      | time                     | 10:20                                 |
      | status                   | OPEN                                  |
      | description              | Combined preview target {SCENARIO_ID} |
      | otherLocationDescription | Combined venue {SCENARIO_ID}          |
      | cjaCode                  | 01                                    |
    Then User Verify Response Status Code Should Be "201"
    And User Stores Response Body Property "id" As "previewListId"
    # Submit the target job without triggering the form's automatic download.
    When User Makes POST API Request To "/reports/combined-application-list/jobs" With Object Builder:
      | dateFrom                          | todayiso                     |
      | dateTo                            | todayiso                     |
      | location.otherLocationDescription | Combined venue {SCENARIO_ID} |
      | repeatListDetails                 | false                        |
    Then User Verify Response Status Code Should Be "202"
    And User Stores Response Body Property "id" As "combinedJobId"
    # Prepare a second report type for the Recent reports table.
    When User Makes POST API Request To "/reports/list-maintenance/jobs" With Object Builder:
      | dateFrom        | todayiso                              |
      | dateTo          | todayiso                              |
      | listDescription | Combined preview target {SCENARIO_ID} |
    Then User Verify Response Status Code Should Be "202"
    And User Stores Response Body Property "id" As "comparisonJobId"
    When User Signs In With Microsoft SSO As "user1"
    And User Makes GET API Request To "/reports/jobs"
    Then User Verify Response Status Code Should Be "200"
    And User Verify Response Body Array Property "" Should Contain Objects:
      | id               | type                             |
      | :combinedJobId   | COMBINED_APPLICATION_LIST_REPORT |
      | :comparisonJobId | LIST_MAINTENANCE_REPORT          |
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    When User Selects The Radio Button "Combined application list"
    Then User Verifies The Radio Button "Combined application list" Is Selected
    Then User See "Open and closed lists with application and fee details." On The Page
    And User Should See The Table "Recently completed reports"
    And User Should See Table "Recently completed reports" Header "Report type"
    And User Should See Table "Recently completed reports" Header "Completed"
    When User Clicks "Select" In Row Of Table "Recently completed reports" And Verify Menu Options "Preview, Download"
      | Report type               |
      | Combined application list |
    # Download the report for the first time from its preview.
    Given User Starts Capturing Pop Up Windows
    When User Clicks "Select" Then "Preview" Link From Menu In Row Of Table "Recently completed reports" With:
      | Report type               |
      | Combined application list |
    Then User Should See Pop Up Window Named "appreg-report-preview"
    And User Should See Pop Up Window URL Contains "/reports/:combinedJobId/preview"
    When User Opens The Captured Pop Up Window
    Then User Sees Page Heading "Report preview"
    And User See "Combined application list" On The Page
    And User See "Completed todaydisplay at timenowhhmm UK time" On The Page
    And User Should See Row 1 In Table "Report contents" With Values:
      | Application List                      | Other Location               | List Status |
      | Combined preview target {SCENARIO_ID} | Combined venue {SCENARIO_ID} | OPEN        |
    And No Report Is Downloaded
    When User Clicks On The "Download CSV" Button
    Then User Verifies CSV "<CSVFileName>" Is Downloaded
    And User Verifies Latest Downloaded CSV Contains Text "Combined Application List Report" In Row 1
    And User Verifies The Downloaded CSV Has Headers In Row 2:
      | Application List  |
      | List Date         |
      | List Status       |
      | Courthouse Name   |
      | Other Location    |
      | CJA Code          |
      | Case Reference    |
      | Application Code  |
      | Fee Due           |
      | Standard Fee      |
      | Offsite Fee       |
      | Total Fee         |
      | Fee Status        |
      | Payment Reference |
    And User Verifies Latest Downloaded CSV Contains Text "Combined preview target"
    When User Closes The Report Preview And Returns To Recent Reports
    Then User Clears Downloaded CSVs
    # Re-download recently completed report
    When User Starts Monitoring Report Generation Requests
    And User Clicks "Select" Then "Download" Button From Menu In Row Of Table "Recently completed reports" With:
      | Report type               |
      | Combined application list |
    Then User Verifies CSV "<CSVFileName>" Is Downloaded
    And User Verifies Latest Downloaded CSV Contains Text "Combined Application List Report" In Row 1
    And User Verifies Latest Downloaded CSV Contains Text "Combined preview target"
    And User See "The combined application list report has downloaded." On The Page
    And No Report Generation Request Is Made
    And User Clears Downloaded CSVs
    # Preview and close without downloading recently completed report
    Given User Starts Capturing Pop Up Windows
    When User Clicks "Select" Then "Preview" Link From Menu In Row Of Table "Recently completed reports" With:
      | Report type               |
      | Combined application list |
    Then User Should See Pop Up Window URL Contains "/reports/:combinedJobId/preview"
    When User Opens The Captured Pop Up Window
    Then User Should See The Table "Report contents"
    And No Report Is Downloaded
    When User Closes The Report Preview And Returns To Recent Reports
    Then User Should See The Table "Recently completed reports"
    And No Report Is Downloaded
    When User Makes DELETE API Request To "/application-lists/:previewListId"
    Then User Verify Response Status Code Should Be "204"
    Examples:
      | CSVFileName                       |
      | combined_application_list_report- |

  @regression @reports @ARCPOC-2008
  Scenario: Combined Application List Report - Validate Date from and Date to
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    When User Selects The Radio Button "Combined application list"
    When User Starts Monitoring Report Generation Requests
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "Enter date from"
    And User Sees Validation Error Banner "Enter date to"
    When User Set Date Field "Date from" To "27/02/2026"
    And User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "Enter date to"
    When User Clears The Date Field "Date from"
    And User Set Date Field "Date to" To "27/03/2026"
    And User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "Enter date from"
    When User Set Date Field "Date from" To "31/02/2026"
    And User Set Date Field "Date to" To "02/14/2026"
    And User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "Date from must be a valid date"
    And User Sees Validation Error Banner "Date to must be a valid date"
    When User Set Date Field "Date from" To "27/03/2026"
    And User Set Date Field "Date to" To "27/02/2026"
    And User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "Date to must be on or after Date from"
    And No Report Generation Request Is Made

  @regression @reports @ARCPOC-2008
  Scenario: Combined Application List Report - Validate mutually exclusive location filters
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    When User Selects The Radio Button "Combined application list"
    And User Toggles The Accordion "Advanced filters"
    Then User Selects "Leeds Combined Court Centre Set 7" From The Textbox "Court" Autocomplete By Typing "LCCC065"
    And User Should See The Textbox "Criminal justice area" Is Disabled
    And User Should See The Textbox "Other location description" Is Disabled
    Then User Clears The "Court" Textbox
    And User Should See The Textbox "Criminal justice area" Is Enabled
    And User Should See The Textbox "Other location description" Is Enabled
    Then User Enters "Annex" Into The "Other location description" Textbox
    And User Should See The Textbox "Court" Is Disabled
    And User Should See The Textbox "Criminal justice area" Is Enabled
    Then User Selects "London" From The Textbox "Criminal justice area" Autocomplete By Typing "01"
    And User Should See The Textbox "Other location description" Is Enabled
    And User Verifies The "Other location description" Textbox Has Value "Annex"
    Then User Clears The "Other location description" Textbox
    And User Should See The Textbox "Court" Is Disabled
    Then User Clears The "Criminal justice area" Textbox
    And User Should See The Textbox "Court" Is Enabled
