@ARCPOC-2006
Feature: Court locations

    @regression @referencedata @courtlocations @ARCPOC-2006 @ARCPOC-2020
    Scenario Outline: Verify Court Location search functionality
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Clicks On The Link Using Exact Text Match "Court locations"
        Then User Sees Title of Page Contains "Court locations"
        And User Verify The Page Path Matches "^/reference-data/court-locations$"
        And User Sees Page Heading "Court locations"
        And User Should See The Textbox "Code"
        And User Should See The Textbox "Name"
        And User Should See The Date Field "Active on"
        And User Verifies The Date field "Active on" Has Value "today"
        # Verify validation when the required date is cleared.
        When User Clears The Date Field "Active on"
        And User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem" Containing "Enter day, month and year"
        # Verify validation for an invalid date and overlength Code and Name values.
        Then User Enters "<ExceedingLengthCode>" Into The "Code" Textbox
        And User Highlights And Replaces The Text In Text Input "Name" With "<MaxLengthName>X"
        When User Set Date Field "Active on" To "<InvalidDate>"
        And User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem Code must be 10 characters or fewer Name must be 100 characters or fewer Enter a valid date"
        # Apply both length limits on a valid search with no matching records.
        When User Clicks On The "Clear search" Button
        Then User Enters "<UnmatchedCode>" Into The "Code" Textbox
        Then User Enters "<MaxLengthName>" Into The "Name" Textbox
        When User Clicks On The "Search" Button
        Then User See "No court locations found. Try different filters." On The Page
        And User Should Not See The Table "Court locations"
        # Verify matching results by Code alone and with all filters.
        When User Clicks On The "Clear search" Button
        Then User Enters "<Code>" Into The "Code" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Court locations" With Values:
            | Code   | Name   |
            | <Code> | <Name> |
        # Verify matching results using Code, Name and Active on together.
        When User Clicks On The "Clear search" Button
        Then User Enters "<Code>" Into The "Code" Textbox
        And User Enters "<Name>" Into The "Name" Textbox
        When User Set Date Field "Active on" To "<ValidDate>"
        And User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Court locations" With Values:
            | Code   | Name   |
            | <Code> | <Name> |
        # Verify Clear search resets the filters and search by Name alone returns a match.
        When User Clicks On The "Clear search" Button
        Then User Verifies The Date field "Active on" Has Value "today"
        And User Verifies The "Code" Textbox Is Empty
        And User Verifies The "Name" Textbox Is Empty
        And User Should Not See The Table "Court locations"
        Then User Enters "<Name>" Into The "Name" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Court locations" With Values:
            | Code   | Name   |
            | <Code> | <Name> |
        And User Checks Accessibility Of The Current Page
        Examples:
            | ExceedingLengthCode | MaxLengthName                                                                                        | UnmatchedCode | Code   | Name                          | InvalidDate | ValidDate  |
            | 12345678901         | 0123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789 | 1234567890    | RCJ001 | Royal Courts of Justice Set 1 | 31/02/2025  | 01/01/2025 |

    @regression @referencedata @courtlocations @ARCPOC-2006
    Scenario: Verify Court Location sorting behaviour
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Clicks On The Link Using Exact Text Match "Court locations"
        Then User Sees Title of Page Contains "Court locations"
        And User Verify The Page Path Matches "^/reference-data/court-locations$"
        And User Sees Page Heading "Court locations"
        When User Clicks On The "Search" Button
        # Verify the default sort order after searching.
        Then User Should See The Table "Court locations"
        And User Should See Table "Court locations" Header "Code" Has Sort Order "ascending"
        And User Should See Table "Court locations" Header "Name" Has Sort Order "none"
        # Verify Code sort toggles and persists with pagination when navigating away and back.
        When User Clicks On Table Header "Code" In Table "Court locations"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Court locations" Header "Code" Has Sort Order "descending"
        When User Goes To Next Page
        Then User Should See The Button "Search" Is Enabled
        And User Should See The Element "nav[aria-label='Pagination'] a[aria-label='Page 2'][aria-current='page']"
        And User Should See Table "Court locations" Has Rows
        Then User Clicks On The Link Using Exact Text Match "Standard applicants"
        And User Clicks On The Link Using Exact Text Match "Court locations"
        Then User Should See Table "Court locations" Header "Code" Has Sort Order "descending"
        And User Should See The Element "nav[aria-label='Pagination'] a[aria-label='Page 2'][aria-current='page']"
        And User Should See Table "Court locations" Has Rows
        # Verify toggling Code back to ascending resets pagination.
        When User Clicks On Table Header "Code" In Table "Court locations"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Court locations" Header "Code" Has Sort Order "ascending"
        When User Is On First Page
        # Verify Name sort toggles and clears the Code sort.
        When User Clicks On Table Header "Name" In Table "Court locations"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Court locations" Header "Name" Has Sort Order "ascending"
        And User Should See Table "Court locations" Header "Code" Has Sort Order "none"
        And User Should See Table "Court locations" Has Rows
        # Verify toggling Name again sorts in descending order.
        When User Clicks On Table Header "Name" In Table "Court locations"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Court locations" Header "Name" Has Sort Order "descending"
        And User Should See Table "Court locations" Has Rows
