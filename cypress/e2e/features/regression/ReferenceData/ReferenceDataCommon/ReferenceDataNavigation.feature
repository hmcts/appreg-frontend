@regression @referenceData @ARCPOC-2006
Feature: Reference data navigation

    Scenario: Verify Reference Data navigation and independent tab state
        Given User Navigates To The URL "/reference-data/application-codes"
        Then User Verify The Page Path Matches "^/login$"
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        And User Verify The Page Path Matches "^/reference-data/standard-applicants$"
        And User Sees Page Heading "Standard applicants"
        And User Should See The Element "a.govuk-service-navigation__link[href='/reference-data'][aria-current='true']"
        And User Should See The Element "nav[aria-label='Reference data'] a[href='/reference-data/standard-applicants'][aria-current='page']"
        And User Should Not See The Element "nav[aria-label='Reference data'] a[aria-current]:not([href='/reference-data/standard-applicants'])"

        When User Clicks On The Link Using Exact Text Match "Application codes"
        Then User Verify The Page Path Matches "^/reference-data/application-codes$"
        And User Sees Page Heading "Application codes"
        And User Should See The Element "nav[aria-label='Reference data'] a[href='/reference-data/application-codes'][aria-current='page']"
        And User Should Not See The Element "nav[aria-label='Reference data'] a[aria-current]:not([href='/reference-data/application-codes'])"

        When User Clicks On The Link Using Exact Text Match "Result codes"
        Then User Verify The Page Path Matches "^/reference-data/result-codes$"
        And User Sees Page Heading "Result codes"
        And User Should See The Element "nav[aria-label='Reference data'] a[href='/reference-data/result-codes'][aria-current='page']"
        And User Should Not See The Element "nav[aria-label='Reference data'] a[aria-current]:not([href='/reference-data/result-codes'])"

        When User Clicks On The Link Using Exact Text Match "Court locations"
        Then User Verify The Page Path Matches "^/reference-data/court-locations$"
        And User Sees Page Heading "Court locations"
        And User Should See The Element "nav[aria-label='Reference data'] a[href='/reference-data/court-locations'][aria-current='page']"
        And User Should Not See The Element "nav[aria-label='Reference data'] a[aria-current]:not([href='/reference-data/court-locations'])"

        When User Enters "RCJ001" Into The "Code" Textbox
        And User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Court locations" With Values:
            | Code   | Name                          |
            | RCJ001 | Royal Courts of Justice Set 1 |
        When User Clicks On The Link Using Exact Text Match "Result codes"
        And User Enters "APPC" Into The "Code" Textbox
        And User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Result codes" With Values:
            | Code | Title                 |
            | APPC | Appeal to Crown Court |
        When User Clicks On The Link Using Exact Text Match "Court locations"
        Then User Verifies The "Code" Textbox Has Value "RCJ001"
        And User Should See Row 1 In Table "Court locations" With Values:
            | Code   | Name                          |
            | RCJ001 | Royal Courts of Justice Set 1 |

        When User Clicks On The "Clear search" Button
        Then User Verifies The "Code" Textbox Is Empty
        And User Should Not See The Table "Court locations"
        When User Clicks On The Link Using Exact Text Match "Result codes"
        Then User Verifies The "Code" Textbox Has Value "APPC"
        And User Should See Row 1 In Table "Result codes" With Values:
            | Code | Title                 |
            | APPC | Appeal to Crown Court |
        When User Clicks On The Link Using Exact Text Match "Court locations"
        Then User Verifies The "Code" Textbox Is Empty
        And User Should Not See The Table "Court locations"
