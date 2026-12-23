Feature: SearchWarrants Report

  @regression @reports @ARCPOC-381 @ARCPOC-247 @ARCPOC-1971
  Scenario Outline: SearchWarrants Report - Download Report for Courts
    Given User Has No Downloaded CSVs
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User Sees Title of Page Contains "Reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Search warrants"
    Then User See "Provides an index of all search warrants by date and location filters." On The Page
    When User Toggles The Accordion "Advanced filters"
    When User Clicks On The "Download CSV" Button
    # No date filters set, so validation error expected
    Then User Sees Validation Error Banner "There is a problem Enter date from Enter date to"
    # Set From Date only
    When User Set Date Field "Date from" To "27/02/2026"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "There is a problem Enter date to"
    # Set To Date only
    When User Clicks On The "Clear filters" Button
    When User Set Date Field "Date to" To "27/03/2026"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "There is a problem Enter date from"
    # Set invalid date formats
    When User Set Date Field "Date from" To "31/02/2026"
    When User Set Date Field "Date to" To "02/14/2026"
    When User Clicks On The "Download CSV" Button
    Then User Sees Validation Error Banner "Date from must be a valid date Date to must be a valid date"
    # Set valid date range
    When User Set Date Field "Date from" To "27/02/2026"
    When User Set Date Field "Date to" To "27/03/2026"
    Then User Selects "Cardiff Crown Court Set 4" From The Textbox "Court" Autocomplete By Typing "Cardiff"
    When User Clicks On The "Download CSV" Button
    Then User Verifies CSV "<CSVFileName>" Is Downloaded
    Then User Sees Success Banner "Report downloaded" Containing "The search warrants report has downloaded."
    Then User Verifies Latest Downloaded CSV Contains Text "Search Warrants Report" In Row 1
    Then User Verifies The Downloaded CSV Has Headers In Row 2:
      | List Date                |
      | List Court House Name    |
      | List Other Location      |
      | CJA Code                 |
      | Standard Applicant Code  |
      | Applicant Name/Surname   |
      | Application Code         |
      | Application Code Wording |
    Then User Clears Downloaded CSVs
    Then User Should See Row In Table "Recently completed reports" With Values:
      | Report type     | Completed                   |
      | Search warrants | todaydisplay at timenowhhmm |
    Examples:
      | CSVFileName                     |
      | search-warrants-report-todayiso |

  @regression @reports @ARCPOC-381 @ARCPOC-247 @SC2
  Scenario Outline: SearchWarrants Report - Download Report for CJA and Other Location
    Given User Has No Downloaded CSVs
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Search warrants"
    When User Toggles The Accordion "Advanced filters"
    When User Set Date Field "Date from" To "27/02/2026"
    When User Set Date Field "Date to" To "27/03/2026"
    Then User Selects "London" From The Textbox "Criminal Justice Area" Autocomplete By Typing "01"
    Then User Enters "Other location 1" Into The "Other location description" Textbox
    When User Clicks On The "Download CSV" Button
    Then User Verifies CSV "<CSVFileName>" Is Downloaded
    Then User Sees Success Banner "Report downloaded" Containing "The search warrants report has downloaded."
    Then User Verifies Latest Downloaded CSV Contains Text "Search Warrants Report" In Row 1
    Then User Verifies The Downloaded CSV Has Headers In Row 2:
      | List Date                |
      | List Court House Name    |
      | List Other Location      |
      | CJA Code                 |
      | Standard Applicant Code  |
      | Applicant Name/Surname   |
      | Application Code         |
      | Application Code Wording |
    Then User Clears Downloaded CSVs
    Then User Should See Row In Table "Recently completed reports" With Values:
      | Report type     | Completed                   |
      | Search warrants | todaydisplay at timenowhhmm |
    Examples:
      | CSVFileName                     |
      | search-warrants-report-todayiso |

  @regression @reports @ARCPOC-1401
  Scenario: Search warrants Report - verify "Clear search" button functionality
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Search warrants"
    When User Set Date Field "Date from" To "27/02/2026"
    When User Set Date Field "Date to" To "27/03/2026"
    Then User Selects "Cardiff Crown Court Set 4" From The Textbox "Court" Autocomplete By Typing "Cardiff"
    When User Clicks On The "Clear filters" Button
    Then User Verifies The Date field "Date from" Is Empty
    Then User Verifies The Date field "Date to" Is Empty
    Then User Verifies The "Court" Textbox Is Empty

  @regression @reports @ARCPOC-1401
  Scenario: Search warrants Report - verify "Clear search" button functionality (CJA + Other location)
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reports"
    Then User Verify The Page URL Contains "/reports"
    Then User See "Reports" On The Page
    Then User See "Select the report you wish to download?" On The Page
    When User Selects The Radio Button "Search warrants"
    When User Toggles The Accordion "Advanced filters"
    When User Set Date Field "Date from" To "27/02/2026"
    When User Set Date Field "Date to" To "27/03/2026"
    Then User Selects "London" From The Textbox "Criminal Justice Area" Autocomplete By Typing "01"
    Then User Enters "Other location 1" Into The "Other location description" Textbox
    When User Clicks On The "Clear filters" Button
    Then User Verifies The Date field "Date from" Is Empty
    Then User Verifies The Date field "Date to" Is Empty
    Then User Verifies The "Criminal Justice Area" Textbox Is Empty
    Then User Verifies The "Other location description" Textbox Is Empty
