@regression @referenceData @ARCPOC-2006 @ARCPOC-2022
Feature: Reference data navigation

    Scenario: Verify Reference Data navigation and independent tab state
        Given User Navigates To The URL "/reference-data/application-codes"
        Then User Verify The Page Path Matches "^/login$"
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        And User Should See The Element "a.govuk-service-navigation__link[href='/reference-data'][aria-current='true']"
        And User Should See The Element "nav[aria-label='Reference data'] a[href='/reference-data/standard-applicants'][aria-current='page']"
        And User Should Not See The Element "nav[aria-label='Reference data'] a[aria-current]:not([href='/reference-data/standard-applicants'])"
        # Verify the active tab updates when switching to Court locations
        Then User Clicks On The Link Using Exact Text Match "Court locations"
        And User Should See The Element "nav[aria-label='Reference data'] a[href='/reference-data/court-locations'][aria-current='page']"
        And User Should Not See The Element "nav[aria-label='Reference data'] a[aria-current]:not([href='/reference-data/court-locations'])"
        # Verify search state is preserved independently when switching tabs
        Then User Enters "RCJ001" Into The "Code" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Court locations" With Values:
            | Code   | Name                          |
            | RCJ001 | Royal Courts of Justice Set 1 |
        # Search Result codes and Fees before returning to Court locations.
        Then User Clicks On The Link Using Exact Text Match "Result codes"
        # Both tabs have a Code textbox. Wait for the destination before typing.
        Then User Sees Page Heading "Result codes"
        And User Enters "APPC" Into The "Code" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Result codes" With Values:
            | Code | Title                 |
            | APPC | Appeal to Crown Court |
        Then User Clicks On The Link Using Exact Text Match "Fees"
        And User Should See The Element "nav[aria-label='Reference data'] a[href='/reference-data/fees'][aria-current='page']"
        And User Should Not See The Element "nav[aria-label='Reference data'] a[aria-current]:not([href='/reference-data/fees'])"
        And User Sees Page Heading "Fees"
        And User Enters "CO1.1" Into The "Reference" Textbox
        When User Set Date Field "Active on" To "21/12/2026"
        And User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Fees" With Values:
            | Reference | Amount |
            | CO1.1     | £30.00 |
        Then User Clicks On The Link Using Exact Text Match "Court locations"
        Then User Should See Row 1 In Table "Court locations" With Values:
            | Code   | Name                          |
            | RCJ001 | Royal Courts of Justice Set 1 |
        And User Verifies The "Code" Textbox Has Value "RCJ001"
        # Clearing Court locations leaves the Result codes and Fees searches intact.
        When User Clicks On The "Clear search" Button
        Then User Verifies The "Code" Textbox Is Empty
        And User Should Not See The Table "Court locations"
        Then User Clicks On The Link Using Exact Text Match "Result codes"
        Then User Should See Row 1 In Table "Result codes" With Values:
            | Code | Title                 |
            | APPC | Appeal to Crown Court |
        And User Verifies The "Code" Textbox Has Value "APPC"
        Then User Clicks On The Link Using Exact Text Match "Court locations"
        Then User Sees Page Heading "Court locations"
        And User Verifies The "Code" Textbox Is Empty
        And User Should Not See The Table "Court locations"
        Then User Clicks On The Link Using Exact Text Match "Fees"
        Then User Should See Row 1 In Table "Fees" With Values:
            | Reference | Amount |
            | CO1.1     | £30.00 |
        And User Verifies The "Reference" Textbox Has Value "CO1.1"
        And User Verifies The Date field "Active on" Has Value "21/12/2026"
