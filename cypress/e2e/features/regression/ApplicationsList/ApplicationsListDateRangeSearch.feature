Feature: Applications List Date Range Search

  @regression @applicationsList @ARCPOC-1937
  Scenario: Search application lists by date range and court
    Given User Authenticates Via API As "user1"
    When User Makes POST API Request To "/application-lists" With Body:
      | date        | time  | status | description                | courtLocationCode |
      | todayiso-2d | 10:00 | OPEN   | Range {SCENARIO_ID} before | LCCC065           |
    Then User Verify Response Status Code Should Be "201"
    When User Makes POST API Request To "/application-lists" With Body:
      | date        | time  | status | description               | courtLocationCode |
      | todayiso-1d | 10:00 | OPEN   | Range {SCENARIO_ID} start | LCCC065           |
    Then User Verify Response Status Code Should Be "201"
    When User Makes POST API Request To "/application-lists" With Body:
      | date     | time  | status | description                | courtLocationCode |
      | todayiso | 10:00 | OPEN   | Range {SCENARIO_ID} middle | LCCC065           |
    Then User Verify Response Status Code Should Be "201"
    When User Makes POST API Request To "/application-lists" With Body:
      | date        | time  | status | description             | courtLocationCode |
      | todayiso+1d | 10:00 | OPEN   | Range {SCENARIO_ID} end | LCCC065           |
    Then User Verify Response Status Code Should Be "201"
    When User Makes POST API Request To "/application-lists" With Body:
      | date        | time  | status | description               | courtLocationCode |
      | todayiso+2d | 10:00 | OPEN   | Range {SCENARIO_ID} after | LCCC065           |
    Then User Verify Response Status Code Should Be "201"
    When User Makes POST API Request To "/application-lists" With Body:
      | date     | time  | status | description                     | courtLocationCode |
      | todayiso | 10:00 | OPEN   | Range {SCENARIO_ID} other court | LCCC025           |
    Then User Verify Response Status Code Should Be "201"
    When User Signs In With Microsoft SSO As "user1"
    When User Toggles The Accordion "Advanced search"
    When User Set Date Field "From Date" To "today-1d"
    When User Set Date Field "To Date" To "today+1d"
    Then User Enters "Range {SCENARIO_ID}" Into The "List description" Textbox
    When User Submits The Application List Search
    Then User Should Not See Row In Table "Lists" With Values:
      | Description                |
      | Range {SCENARIO_ID} before |
      | Range {SCENARIO_ID} after  |
    # Use a unique description and the existing first-row assertion for each boundary.
    Then User Enters "Range {SCENARIO_ID} start" Into The "List description" Textbox
    When User Submits The Application List Search
    Then User Should See Row 1 In Table "Lists" With Values:
      | Description               |
      | Range {SCENARIO_ID} start |
    Then User Enters "Range {SCENARIO_ID} middle" Into The "List description" Textbox
    When User Submits The Application List Search
    Then User Should See Row 1 In Table "Lists" With Values:
      | Description                |
      | Range {SCENARIO_ID} middle |
    Then User Enters "Range {SCENARIO_ID} end" Into The "List description" Textbox
    When User Submits The Application List Search
    Then User Should See Row 1 In Table "Lists" With Values:
      | Description             |
      | Range {SCENARIO_ID} end |
    # Both dates may be equal.
    When User Set Date Field "From Date" To "today"
    When User Set Date Field "To Date" To "today"
    Then User Enters "Range {SCENARIO_ID} middle" Into The "List description" Textbox
    When User Submits The Application List Search
    Then User Should See Row 1 In Table "Lists" With Values:
      | Description                |
      | Range {SCENARIO_ID} middle |
    # A court filter must exclude another court in the same date range.
    Then User Enters "Range {SCENARIO_ID}" Into The "List description" Textbox
    Then User Selects "Leeds Combined Court Centre Set 7" From The Textbox "Court" Autocomplete By Typing "LCCC065"
    When User Submits The Application List Search
    Then User Should See Row 1 In Table "Lists" With Values:
      | Description                | Location                          |
      | Range {SCENARIO_ID} middle | Leeds Combined Court Centre Set 7 |
    Then User Should Not See Row In Table "Lists" With Values:
      | Description                     |
      | Range {SCENARIO_ID} other court |
    Then User Enters "Range {SCENARIO_ID} no match" Into The "List description" Textbox
    When User Submits The Application List Search
    Then User Sees Notification Banner "Important No lists found Try different filters, or create a new list"
    Then User Should Not See The Table "Lists"

  @regression @applicationsList @ARCPOC-1937
  Scenario Outline: Validate incomplete and invalid application list date ranges
    When User Signs In With Microsoft SSO As "user1"
    When User Toggles The Accordion "Advanced search"
    When User Set Date Field "From Date" To "<FromDate>"
    When User Set Date Field "To Date" To "<ToDate>"
    When User Clicks On The "Search" Button
    Then User Sees Validation Error Banner "There is a problem <Message>"
    Then User Should Not See The Table "Lists"

    Examples:
      | FromDate   | ToDate     | Message                 |
      | today      | *SKIP*     | Enter a To Date         |
      | *SKIP*     | today      | Enter a From Date       |
      | 99/99/9999 | today      | Enter a valid From Date |
      | today      | 99/99/9999 | Enter a valid To Date   |
